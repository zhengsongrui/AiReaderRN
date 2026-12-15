/**
 * 听书播放器（JS 层独立状态 + 连播调度）
 *
 * - 只在这里维护听书模式与播放位置（章起点 + 句序号），不依赖 React / 页面状态。
 * - 自己从解析仓库取章节列表、读章正文、排版分句，逐句调用统一 TTS 入口 speakText。
 * - 读完一句自动读下一句；当前章读完自动跳到下一章第 0 句；全书读完自动退出听书模式。
 * - UI 只订阅本模块状态做对齐展示，翻章不会影响播放。
 */

import { Alert } from 'react-native';

import type { ShelfBook } from '../../../types/book.types';
import type { ParsedChapterSpan } from '../../../types/parse.types';
import type { ParagraphLayout } from '../../../types/reader.types';
import { getBookParseState } from '../../common/bookParseStore';
import { layoutChapter } from '../chapterLayout';
import { readChapterText } from '../chapterReader';
import { countSentences, getSentenceText } from '../readingAnchor';
import { isTtsCancelled, speakText, stopTts } from '../tts/ttsClient';
import type { ListenPlayerState } from './types/listenPlayer.types';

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

/** 当前播放的书；停止后置空 */
let currentBook: ShelfBook | null = null;

/** 当前播放章排版缓存：只保留正在播放的这一章 */
let layoutCache: {
  bookId: string;
  chapterStart: number;
  layout: ParagraphLayout[];
} | null = null;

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

/** 读取当前状态（引用稳定） */
export function getListenPlayerState(): ListenPlayerState {
  return state;
}

/** 当前会话是否仍然有效：会话号一致、听书中且未暂停 */
function isSessionActive(mySession: number): boolean {
  return mySession === session && state.listening && !state.paused;
}

/** 取指定章的排版：命中缓存直接复用，否则读正文并排版 */
async function loadLayout(
  book: ShelfBook,
  chapter: ParsedChapterSpan,
): Promise<ParagraphLayout[]> {
  if (
    layoutCache &&
    layoutCache.bookId === book.id &&
    layoutCache.chapterStart === chapter.start
  ) {
    return layoutCache.layout;
  }
  const text = await readChapterText(book, chapter);
  const layout = layoutChapter(text);
  layoutCache = { bookId: book.id, chapterStart: chapter.start, layout };
  return layout;
}

/**
 * 连播主循环：从指定章节与句开始逐句朗读。
 *
 * - 每句朗读前先更新位置（UI 立即高亮，先亮后读）。
 * - speakText resolve 视为读完一句，自动下一句；章末切下一章第 0 句。
 * - 全书最后一句读完（没有下一章）按停止听书处理，自动退出听书模式。
 * - 会话号变化（暂停 / 停止 / 点句顶替）后立即返回，不再续播。
 * - 读章或朗读失败时提示并退出听书模式，避免停在听书态却没有循环在跑。
 */
async function playSequence(
  mySession: number,
  book: ShelfBook,
  startChapterStart: number,
  startSentenceIndex: number,
): Promise<void> {
  let chapterStart = startChapterStart;
  let sentenceIndex = startSentenceIndex;

  while (isSessionActive(mySession)) {
    // 每轮重新取章节列表：解析中目录增长也能读到新封的章
    const chapters = getBookParseState(book.id).chapters;
    const chapterIndex = chapters.findIndex(item => item.start === chapterStart);
    if (chapterIndex < 0) {
      // 找不到章节（目录重建 / 书被清理）：结束本次连播，保持当前状态
      return;
    }

    let layout: ParagraphLayout[];
    try {
      layout = await loadLayout(book, chapters[chapterIndex]);
    } catch (error) {
      if (!isSessionActive(mySession)) {
        return;
      }
      Alert.alert('无法朗读', (error as Error)?.message ?? '章节正文读取失败');
      stopListen();
      return;
    }
    if (!isSessionActive(mySession)) {
      return;
    }

    const total = countSentences(layout);
    if (total === 0) {
      // 空章没有可读句：有下一章就直接进入下一章，否则按全书读完处理
      const next = chapters[chapterIndex + 1];
      if (!next) {
        stopListen();
        return;
      }
      chapterStart = next.start;
      sentenceIndex = 0;
      continue;
    }

    // 句序号越界时夹回合法范围（换章进入一般为 0）
    if (sentenceIndex < 0 || sentenceIndex >= total) {
      sentenceIndex = 0;
    }

    const text = getSentenceText(layout, sentenceIndex);
    if (text) {
      // 先更新位置（UI 立即高亮），再朗读
      setPlayingPosition(chapterStart, sentenceIndex);

      try {
        await speakText(text);
      } catch (error) {
        // 被新请求顶替 / 暂停 / 停止：静默结束
        if (isTtsCancelled(error)) {
          return;
        }
        Alert.alert('无法朗读', (error as Error)?.message ?? '系统朗读不可用');
        stopListen();
        return;
      }

      // 读完这一句后再确认会话有效：期间可能已被暂停 / 停止 / 点句顶替
      if (!isSessionActive(mySession)) {
        return;
      }
    }

    // 读完（或空句跳过）后推进：先下一句，再下一章；全书读完自动退出听书模式
    if (sentenceIndex + 1 < total) {
      sentenceIndex += 1;
      continue;
    }

    const next = chapters[chapterIndex + 1];
    if (!next) {
      stopListen();
      return;
    }
    chapterStart = next.start;
    sentenceIndex = 0;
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
  // 换书时丢弃上一本的排版缓存
  if (currentBook && currentBook.id !== book.id) {
    layoutCache = null;
  }
  beginSequence(book, chapterStart, sentenceIndex);
}

/**
 * 听书模式下点击正文句子：打断当前连播，从该章该句开始重新连播。
 * 不在听书模式时忽略。
 */
export function playFrom(chapterStart: number, sentenceIndex: number): void {
  if (!state.listening || !currentBook) {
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
  if (!currentBook || !state.position) {
    updateState({ ...state, paused: false });
    return;
  }
  beginSequence(
    currentBook,
    state.position.chapterStart,
    state.position.sentenceIndex,
  );
}

/** 停止听书：停止发声并退出听书模式（清位置、清高亮） */
export function stopListen(): void {
  session += 1;
  stopTts();
  currentBook = null;
  layoutCache = null;
  updateState(IDLE_STATE);
}

/*
 * 预留（本轮只写注释，不实现）：
 * 1. 视窗对齐：下一步由 UI 订阅本模块 position 做自动滚动，同样只在播放章 === 显示章时对齐；
 * 2. 设置项（语速 / 音色）：在 speakText 前把设置传给引擎适配层即可；
 * 3. 连播进度写入阅读进度：需要时在 position 更新处加 saveAnchor 调用。
 */
