/**
 * 听书预取与下一章解析
 *
 * - 从 listenPlayer 抽出的读数据逻辑：解析下一章封章时机、按全书句子顺序预取未来 x 句。
 * - 不持有播放器会话状态：是否需要继续由调用方传入 isSessionActive / isWanted 判断。
 * - 预取只提交音频准备，不发声，不阻塞当前句朗读。
 */

import type { ShelfBook } from '../../../types/book.types';
import type { ParsedChapterSpan } from '../../../types/parse.types';
import type { ParagraphLayout } from '../../../types/reader.types';
import {
  getBookParseState,
  subscribeBookParse,
} from '../../common/bookParseStore';
import {
  getEnginePrefetchCount,
  getListenSettings,
} from '../../common/listenSettings';
import { loadChapterLayout } from '../chapterLayoutCache';
import { countSentences, getSentenceText } from '../readingAnchor';
import { prefetchText } from '../tts/ttsClient';

/** 解析中等待下一章封章的轮询间隔（毫秒） */
const WAIT_PARSE_INTERVAL = 120;

/** 预取窗口启动参数：由播放器提供当前句上下文与会话有效性判断 */
export type ListenPrefetchStart = {
  /** 当前播放的书 */
  book: ShelfBook;
  /** 当前章起点 */
  chapterStart: number;
  /** 当前句序号 */
  sentenceIndex: number;
  /** 当前章排版 */
  layout: ParagraphLayout[];
  /** 当前章总句数 */
  total: number;
  /** 当前会话是否仍有效：播放器用来判断是否继续预取 */
  isSessionActive: () => boolean;
};

/** 预取轮次：每次新窗口或暂停/停止/切换会话时自增，旧异步预取任务据此退出 */
let prefetchRound = 0;

/** 作废进行中的预取窗口任务 */
export function invalidatePrefetch(): void {
  prefetchRound += 1;
}

/**
 * 取当前章的下一章。
 *
 * - 立即检查一次：已有下一章直接返回；解析结束仍没有则返回 null；
 * - 仍在解析时订阅目录更新并轮询会话有效性，出现下一章 / 解析结束 / 会话失效后结束等待。
 *
 * @param isWanted 是否仍需要等待（通常包装会话有效性与预取窗口有效性）
 */
export function resolveNextChapter(
  bookId: string,
  chapterStart: number,
  isWanted: () => boolean,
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
      // 会话失效或预取窗口已过期：结束等待
      if (!isWanted()) {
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
    check();
  });
}

/**
 * 从当前句之后的下一句开始，按全书句子顺序连续收集 count 句并提交预取。
 *
 * - 只读数据：同章不够自动跨到下一章，空章跳过；解析中等待封章，解析结束且无后续才停止。
 * - 每次 await 后检查预取轮次与会话，暂停/停止/点句/跳章后旧任务自然退出。
 * - 预取只提交下载，不发声，不阻塞当前句朗读；系统语音或 x=0 时由调用方跳过。
 */
async function prefetchWindow(
  book: ShelfBook,
  startChapterStart: number,
  startSentenceIndex: number,
  startLayout: ParagraphLayout[],
  startTotal: number,
  count: number,
  active: () => boolean,
): Promise<void> {
  let chapterStart = startChapterStart;
  let layout = startLayout;
  let total = startTotal;
  let nextIndex = startSentenceIndex + 1;
  let remaining = count;

  while (remaining > 0 && active()) {
    // 当前章内还有句子：直接取文本提交预取
    while (nextIndex < total && remaining > 0) {
      const text = getSentenceText(layout, nextIndex);
      if (text) {
        prefetchText(text);
        remaining -= 1;
      }
      nextIndex += 1;
    }
    if (remaining <= 0 || !active()) {
      return;
    }

    // 当前章已取完：统一走 resolveNextChapter（已有下一章立即返回；
    // 解析中等待封章；解析结束仍无后续章返回 null）
    const next = await resolveNextChapter(book.id, chapterStart, active);
    if (next.aborted || !next.chapter || !active()) {
      return;
    }
    const nextChapter = next.chapter;

    // 加载下一章排版；失败静默，真正播放到该章时再按正常流程报错
    try {
      layout = await loadChapterLayout(book, nextChapter);
    } catch {
      return;
    }
    if (!active()) {
      return;
    }
    chapterStart = nextChapter.start;
    total = countSentences(layout);
    nextIndex = 0;
  }
}

/**
 * 为当前播放位置提交一轮预取窗口：从下一句起向后连续取 x 句。
 * 系统语音或预取句数为 0 时直接跳过，不读取额外章节正文。
 */
export function startPrefetchAhead({
  book,
  chapterStart,
  sentenceIndex,
  layout,
  total,
  isSessionActive,
}: ListenPrefetchStart): void {
  const count = getEnginePrefetchCount(getListenSettings());
  if (count <= 0) {
    return;
  }
  const myRound = (prefetchRound += 1);
  const active = () => myRound === prefetchRound && isSessionActive();
  prefetchWindow(
    book,
    chapterStart,
    sentenceIndex,
    layout,
    total,
    count,
    active,
  ).catch(() => {});
}
