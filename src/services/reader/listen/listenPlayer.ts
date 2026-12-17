/**
 * 听书播放器（JS 层独立状态 + 连播调度）
 *
 * - 只在这里维护听书模式与播放位置（章起点 + 句序号），不依赖 React / 页面状态。
 * - 自己从解析仓库取章节列表、读章正文排版，逐句调用统一 TTS 入口 speakText。
 * - 读完一句自动读下一句；当前章读完自动跳到下一章第 0 句；全书读完自动退出听书模式。
 * - 解析中当前最后一个已封章读完时等待下一章封章，不提前判定全书结束。
 * - 异常统一退出听书模式，错误文案通过 subscribeListenError 交给 UI 层提示（本文件不依赖 UI）。
 * - UI 只订阅本模块状态做对齐展示，翻章不会影响播放。
 */

import type { ShelfBook } from '../../../types/book.types';
import type { ParsedChapterSpan } from '../../../types/parse.types';
import type { ParagraphLayout } from '../../../types/reader.types';
import {
  getBookParseState,
  subscribeBookParse,
} from '../../common/bookParseStore';
import {
  clearChapterLayoutCache,
  loadChapterLayout,
} from '../chapterLayoutCache';
import { countSentences, getSentenceText } from '../readingAnchor';
import { isTtsCancelled, speakText, stopTts } from '../tts/ttsClient';
import type { ListenPlayerState } from './types/listenPlayer.types';

/** 解析中等待下一章封章的轮询间隔（毫秒） */
const WAIT_PARSE_INTERVAL = 120;

/** 未开始的固定状态：无变化时 getSnapshot 返回同一对象 */
const IDLE_STATE: ListenPlayerState = {
  listening: false,
  paused: false,
  position: null,
};

/** 当前状态：字段变化时整体替换，保证订阅快照引用稳定 */
let state: ListenPlayerState = IDLE_STATE;

/** 状态订阅者集合 */
const listeners = new Set<() => void>();

/** 错误提示订阅者集合：由 UI 层订阅后负责弹窗 */
const errorListeners = new Set<(message: string) => void>();

/** 当前播放的书；停止后置空 */
let currentBook: ShelfBook | null = null;

/** 会话号：开始 / 暂停 / 停止都自增，旧连播循环据此自然失效 */
let session = 0;

/** 更新状态：只有字段变化才替换对象并通知订阅者 */
function updateState(next: ListenPlayerState): void {
  if (
    state.listening === next.listening &&
    state.paused === next.paused &&
    state.position?.chapterStart === next.position?.chapterStart &&
    state.position?.sentenceIndex === next.position?.sentenceIndex
  ) {
    return;
  }
  state = next;
  listeners.forEach(listener => listener());
}

/** 更新播放位置并保持听书态：开始新会话与每句朗读前共用 */
function setPlayingPosition(chapterStart: number, sentenceIndex: number): void {
  updateState({
    listening: true,
    paused: false,
    position: { chapterStart, sentenceIndex },
  });
}

/** 订阅状态变化，返回取消订阅函数 */
export function subscribeListenPlayer(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 订阅听书错误提示（文案），返回取消订阅函数 */
export function subscribeListenError(
  listener: (message: string) => void,
): () => void {
  errorListeners.add(listener);
  return () => {
    errorListeners.delete(listener);
  };
}

/** 通知 UI 层一次听书失败；没有订阅者时静默 */
function notifyListenError(message: string): void {
  errorListeners.forEach(listener => listener(message));
}

/** 读取当前状态（引用稳定） */
export function getListenPlayerState(): ListenPlayerState {
  return state;
}

/** 当前会话是否仍然有效：会话号一致、听书中且未暂停 */
function isSessionActive(mySession: number): boolean {
  return mySession === session && state.listening && !state.paused;
}

/** 听书失败：先通知错误，再统一清空听书状态与发声，避免停在听书态却没有循环 */
function failListen(message: string): void {
  notifyListenError(message);
  stopListen();
}

/**
 * 取当前章的下一章。
 *
 * - 立即检查一次：已有下一章直接返回；解析结束仍没有则返回 null；
 * - 仍在解析时订阅目录更新并轮询会话有效性，出现下一章 / 解析结束 / 会话失效后结束等待。
 */
function resolveNextChapter(
  bookId: string,
  chapterStart: number,
  mySession: number,
): Promise<{ chapter: ParsedChapterSpan | null; aborted: boolean }> {
  return new Promise(resolve => {
    let finished = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let unsubscribe: (() => void) | null = null;

    const finish = (chapter: ParsedChapterSpan | null, aborted: boolean) => {
      if (finished) {
        return;
      }
      finished = true;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      unsubscribe?.();
      unsubscribe = null;
      resolve({ chapter, aborted });
    };

    const check = () => {
      if (finished) {
        return;
      }
      if (!isSessionActive(mySession)) {
        finish(null, true);
        return;
      }

      const parseState = getBookParseState(bookId);
      const chapterIndex = parseState.chapters.findIndex(
        item => item.start === chapterStart,
      );
      const next =
        chapterIndex >= 0 ? parseState.chapters[chapterIndex + 1] ?? null : null;
      if (next) {
        finish(next, false);
        return;
      }
      // 当前章已不在目录（书被删除 / 状态被清理）或解析已结束：不再等待
      if (chapterIndex < 0 || parseState.status !== 'parsing') {
        finish(null, false);
        return;
      }
      // 仍在解析：先等目录订阅通知，再用定时轮询兜底检查会话是否已失效
      if (timer) {
        clearTimeout(timer);
      }
      timer = setTimeout(check, WAIT_PARSE_INTERVAL);
    };

    unsubscribe = subscribeBookParse(bookId, check);
    if (finished) {
      // 订阅回调可能同步结束等待，此时立即退订避免悬挂
      unsubscribe();
      unsubscribe = null;
      return;
    }
    check();
  });
}

/**
 * 连播主循环：从指定章节与句开始逐句朗读。
 *
 * - 每句朗读前先更新位置（UI 立即高亮，先亮后读）。
 * - speakText resolve 视为读完一句，自动下一句；章末切下一章第 0 句。
 * - 解析中最后一个已封章读完时等待下一章封章；解析结束仍没有下一章则自动退出听书模式。
 * - 会话号变化（暂停 / 停止 / 点句顶替）后立即返回，不再续播。
 * - 读章或朗读失败时通知 UI 并退出听书模式，避免停在听书态却没有循环在跑。
 */
async function playSequence(
  mySession: number,
  book: ShelfBook,
  startChapterStart: number,
  startSentenceIndex: number,
): Promise<void> {
  let chapterStart = startChapterStart;
  let sentenceIndex = startSentenceIndex;
  /** 当前播放章的排版：同一章多句复用，换章时再通过共享缓存加载 */
  let currentLayout: {
    chapterStart: number;
    layout: ParagraphLayout[];
  } | null = null;

  /** 切到下一章并从第 0 句继续；返回 false 表示本轮连播应结束 */
  const advanceToNextChapter = async (): Promise<boolean> => {
    const next = await resolveNextChapter(book.id, chapterStart, mySession);
    if (next.aborted) {
      return false;
    }
    if (!next.chapter) {
      stopListen();
      return false;
    }
    chapterStart = next.chapter.start;
    sentenceIndex = 0;
    currentLayout = null;
    return true;
  };

  while (isSessionActive(mySession)) {
    // 每轮重新取章节列表：解析中目录增长也能读到新封的章
    const chapters = getBookParseState(book.id).chapters;
    const chapterIndex = chapters.findIndex(item => item.start === chapterStart);
    if (chapterIndex < 0) {
      // 章节已失效（目录重建 / 书被清理）：统一退出，避免停留在无循环的听书态
      stopListen();
      return;
    }

    let layout: ParagraphLayout[];
    if (currentLayout && currentLayout.chapterStart === chapterStart) {
      layout = currentLayout.layout;
    } else {
      try {
        layout = await loadChapterLayout(book, chapters[chapterIndex]);
      } catch (error) {
        if (!isSessionActive(mySession)) {
          return;
        }
        failListen((error as Error)?.message ?? '章节正文读取失败');
        return;
      }
      if (!isSessionActive(mySession)) {
        return;
      }
      currentLayout = { chapterStart, layout };
    }

    const total = countSentences(layout);
    if (total === 0) {
      // 空章没有可读句：解析中先等下一章封章，否则进入下一章或退出听书
      if (!(await advanceToNextChapter())) {
        return;
      }
      continue;
    }

    // 句序号越界时夹回合法范围（换章进入一般为 0）
    if (sentenceIndex < 0 || sentenceIndex >= total) {
      sentenceIndex = 0;
    }

    // 先更新位置（UI 立即高亮），再朗读
    setPlayingPosition(chapterStart, sentenceIndex);
    try {
      // layoutChapter 产生的句子均为非空串，直接取句朗读
      await speakText(getSentenceText(layout, sentenceIndex));
    } catch (error) {
      // 被新请求顶替 / 暂停 / 停止：静默结束
      if (isTtsCancelled(error)) {
        // 会话仍有效说明是被外部取消（非暂停/停止/点句顶替），退出避免停在无循环的听书态
        if (isSessionActive(mySession)) {
          stopListen();
        }
        return;
      }
      if (!isSessionActive(mySession)) {
        return;
      }
      failListen((error as Error)?.message ?? '系统朗读不可用');
      return;
    }

    // 读完这一句后再确认会话有效：期间可能已被暂停 / 停止 / 点句顶替
    if (!isSessionActive(mySession)) {
      return;
    }

    // 读完（或空句跳过）后推进：先下一句，再下一章；全书读完自动退出听书模式
    if (sentenceIndex + 1 < total) {
      sentenceIndex += 1;
      continue;
    }

    if (!(await advanceToNextChapter())) {
      return;
    }
  }
}

/**
 * 开始一次新的连播会话：作废旧会话、立即停声、先更新位置再进入连播循环。
 */
function beginSequence(
  book: ShelfBook,
  chapterStart: number,
  sentenceIndex: number,
): void {
  currentBook = book;
  session += 1;
  const mySession = session;

  // 立即停掉上一句发声；旧 speak 请求以 cancelled 结算，被旧循环静默丢弃
  stopTts();

  // 先更新位置让 UI 立即高亮，再进循环朗读
  setPlayingPosition(chapterStart, sentenceIndex);

  // playSequence 内部已捕获全部错误，这里无需处理返回的 Promise
  playSequence(mySession, book, chapterStart, sentenceIndex);
}

/**
 * 进入听书模式并从指定章、指定句开始连续朗读。
 * 由 UI 点击「听书」调用，起始句一般传当前可视区第一句。
 */
export function startListen(
  book: ShelfBook,
  chapterStart: number,
  sentenceIndex: number,
): void {
  // 无有效章节时不进入听书模式，避免产生没有循环的听书态
  if (!Number.isFinite(chapterStart) || chapterStart < 0) {
    return;
  }
  // 换书时丢弃上一本的排版缓存
  if (currentBook && currentBook.id !== book.id) {
    clearChapterLayoutCache();
  }
  beginSequence(book, chapterStart, sentenceIndex);
}

/**
 * 听书模式下点击正文句子：打断当前连播，从该章该句开始重新连播。
 * 不在听书模式时忽略。
 */
export function playFrom(chapterStart: number, sentenceIndex: number): void {
  if (!state.listening || !currentBook || chapterStart < 0) {
    return;
  }
  beginSequence(currentBook, chapterStart, sentenceIndex);
}

/** 暂停：作废当前会话并停止发声，保留播放位置与听书模式 */
export function pauseListen(): void {
  if (!state.listening) {
    return;
  }
  session += 1;
  stopTts();
  updateState({ ...state, paused: true });
}

/** 继续：从保留的位置重读当前句并继续连播 */
export function resumeListen(): void {
  if (!state.listening) {
    return;
  }
  const book = currentBook;
  const position = state.position;
  if (!book || !position) {
    // 状态不完整时不留下无循环的听书态
    stopListen();
    return;
  }
  beginSequence(book, position.chapterStart, position.sentenceIndex);
}

/** 停止听书：停止发声并退出听书模式（清位置、清高亮） */
export function stopListen(): void {
  session += 1;
  stopTts();
  currentBook = null;
  clearChapterLayoutCache();
  updateState(IDLE_STATE);
}

/*
 * 后续接入点（本轮不实现）：
 * 1. 设置项（语速 / 音色）：在 speakText 前把设置传给引擎适配层；
 * 2. 连播进度写入阅读进度：在位置更新处调用 saveAnchor。
 */
