/**
 * 解析状态仓库
 *
 * - 模块级状态：页面卸载或切换都不中断解析。
 * - 流式解析：每封一章就写入状态，阅读页可以先读已分完的章。
 * - 解析产物：books / chapters 入库，规范化全文写入派生正文文件。
 */

import { fs } from 'react-native-blob-util';

import {
  beginParsedBook,
  deleteParsedBook,
  findParsedBook,
  finishParsedBook,
  loadChapters,
  saveSealedChapter,
} from '../../db/parsedBookRepo';
import type { ShelfBook } from '../../types/book.types';
import type {
  BookParseState,
  ParsedChapterSpan,
} from '../../types/parse.types';
import {
  ParseCancelledError,
  parseBookFileStream,
} from './parse/bookFileParser';
import { getBookKey } from './bookKey';
import {
  createDerivedTextWriter,
  deleteDerivedText,
} from './parse/derivedText';
import type {
  DerivedTextWriter,
  ParseRunState,
} from './parse/types/parse.types';

/** 空章节列表：解析开始前的稳定引用 */
const NO_CHAPTERS: ParsedChapterSpan[] = [];

/** 固定 idle 快照：保证 useSyncExternalStore 每次拿到同一对象 */
const IDLE_STATE: BookParseState = {
  status: 'idle',
  progress: 0,
  chapters: NO_CHAPTERS,
};

/** 每本书的当前状态 */
const states = new Map<string, BookParseState>();

/** 每本书的订阅者集合 */
const listeners = new Map<string, Set<() => void>>();

/** 正在解析的书，用于阻止同一本书重复启动 */
const running = new Set<string>();

/** 已被删除的书：拦截删除后仍在进行的解析回写，避免残留状态 */
const removed = new Set<string>();

/** 每次解析的运行标记；取消后流式回调立刻停手 */
const runs = new Map<string, ParseRunState>();

/** 通知某本书的订阅者 */
function notify(bookId: string): void {
  listeners.get(bookId)?.forEach(listener => listener());
}

/** 写入状态；状态、整数百分比或章节数变化时才通知，避免高频重渲 */
function update(bookId: string, next: BookParseState, force = false): void {
  // 书已删除：丢弃迟到的进度 / 结果回调
  if (removed.has(bookId)) {
    return;
  }
  const prev = states.get(bookId) ?? IDLE_STATE;
  const changed =
    prev.status !== next.status ||
    Math.floor(prev.progress * 100) !== Math.floor(next.progress * 100) ||
    prev.chapters.length !== next.chapters.length;
  // 无可感知变化时不替换快照，保持 getSnapshot 引用稳定
  if (!force && !changed) {
    return;
  }
  states.set(bookId, next);
  notify(bookId);
}

/** 读取某本书当前解析状态；没有记录时返回固定的 idle 常量 */
export function getBookParseState(bookId: string): BookParseState {
  return states.get(bookId) ?? IDLE_STATE;
}

/** 订阅某本书的状态变化，返回取消订阅函数 */
export function subscribeBookParse(
  bookId: string,
  listener: () => void,
): () => void {
  let set = listeners.get(bookId);
  if (!set) {
    set = new Set();
    listeners.set(bookId, set);
  }
  set.add(listener);

  return () => {
    set.delete(listener);
    if (set.size === 0) {
      listeners.delete(bookId);
    }
  };
}

/**
 * 命中缓存时取回章节索引并发布 ready 状态。
 *
 * @returns 是否命中缓存；未命中返回 false，由调用方重新解析
 */
async function publishIfCached(
  book: ShelfBook,
  key: string,
  size: number,
  mtime: number,
): Promise<boolean> {
  const cached = await findParsedBook(key, size, mtime);
  if (!cached) {
    return false;
  }
  // 命中缓存时章节索引已在库里，直接取回给阅读页
  const chapters = await loadChapters(key);
  update(book.id, { status: 'ready', progress: 1, chapters }, true);
  return true;
}

/**
 * 恢复已缓存书籍的解析状态，供书架启动扫描后调用。
 *
 * - 只有缓存命中才置为 ready，并取回章节索引；未命中保持 idle。
 * - 内存中已有状态时直接跳过，避免覆盖进行中的解析。
 */
export async function restoreParsedBook(book: ShelfBook): Promise<void> {
  if (states.has(book.id)) {
    return;
  }
  try {
    const stat = await fs.stat(book.id);
    await publishIfCached(book, getBookKey(book.id), stat.size, stat.lastModified);
  } catch {
    // 读不到缓存或文件信息时保持 idle，等打开时再解析
  }
}

/**
 * 清除一本书的解析状态，供删除书籍时同步清理。
 *
 * - 取消进行中的解析，流式回调在下一次检查时停下。
 * - 标记为已删除，拦截仍在进行的解析回写状态。
 * - 只清理内存状态，不涉及文件与数据库。
 */
export function clearBookParse(bookId: string): void {
  const run = runs.get(bookId);
  if (run) {
    run.cancelled = true;
  }
  runs.delete(bookId);
  removed.add(bookId);
  states.delete(bookId);
  notify(bookId);
}

/**
 * 启动一本书的后台流式解析。
 *
 * - 解析中或已完成时直接忽略，避免重复读文件。
 * - 优先查数据库缓存，命中直接完成，不读正文。
 * - 失败后再次调用会重新解析。
 */
export function startBookParse(book: ShelfBook): void {
  const current = states.get(book.id);
  if (running.has(book.id) || current?.status === 'ready') {
    return;
  }

  const run = { cancelled: false };
  runs.set(book.id, run);
  // 同一路径被重新导入时解除删除标记，允许正常写入状态
  removed.delete(book.id);
  running.add(book.id);
  update(
    book.id,
    { status: 'parsing', progress: 0, chapters: NO_CHAPTERS },
    true,
  );

  ensureParsed(book, run)
    .catch(() => {})
    .finally(() => {
      running.delete(book.id);
      if (runs.get(book.id) === run) {
        runs.delete(book.id);
      }
    });
}

/** 读缓存或流式解析：边封章边入库，最终把结果写入状态表 */
async function ensureParsed(
  book: ShelfBook,
  run: { cancelled: boolean },
): Promise<void> {
  const key = getBookKey(book.id);

  // 文件大小与修改时间既是缓存校验依据，也是入库字段
  let size = 0;
  let mtime = 0;

  try {
    const stat = await fs.stat(book.id);
    size = stat.size;
    mtime = stat.lastModified;
    // 命中缓存：不需要读正文与重建索引
    if (await publishIfCached(book, key, size, mtime)) {
      return;
    }
  } catch {
    // 缓存或文件信息不可用时按未命中处理，错误由解析阶段统一上报
  }

  /** 已封章数量：入队前固定下标，后续封章继续自增 */
  let sealedCount = 0;
  /**
   * 已落盘的章节：正文追加与索引入库都完成后才放进这里。
   *
   * 状态只发布 published，保证"阅读页能看到的章节 = 派生正文里已经写全的章节"，
   * 否则刚封的章可能只读到半截正文（fs.read 越界只返回已有字节，不会报错）。
   */
  const published: ParsedChapterSpan[] = [];
  /** 派生正文写入器，识别出编码后创建 */
  let writer: DerivedTextWriter | null = null;
  /** 串行队列：保证正文追加与章节入库的先后顺序 */
  let queue: Promise<unknown> = Promise.resolve();
  const enqueue = (task: () => Promise<unknown>): void => {
    queue = queue.then(task);
  };

  try {
    await parseBookFileStream(
      book.id,
      book.name,
      {
        onProgress: progress => {
          if (run.cancelled) {
            return;
          }
          update(book.id, {
            status: 'parsing',
            progress,
            // 进度回调同样只带已落盘章节，避免借进度把未写完的章节放出去
            chapters: [...published],
          });
        },
        onEncoding: encoding => {
          enqueue(async () => {
            // 先备好派生正文与未完成标记，后续章节写入依赖 books 行存在
            writer = await createDerivedTextWriter(book.id);
            await beginParsedBook({
              key,
              path: book.id,
              size,
              mtime,
              encoding,
            });
          });
        },
        onTextChunk: chunk => {
          enqueue(async () => {
            await writer?.write(chunk);
          });
        },
        onChapterSealed: chapter => {
          // 下标在入队前固定：本次封章记录的序号不会因后续封章而变化
          const index = sealedCount;
          sealedCount += 1;
          enqueue(async () => {
            await saveSealedChapter(key, index, chapter);
            if (run.cancelled) {
              return;
            }
            // 落盘之后才发布，阅读页此刻读本章一定能读到完整正文
            published.push(chapter);
            update(
              book.id,
              {
                status: 'parsing',
                progress: getBookParseState(book.id).progress,
                chapters: [...published],
              },
              true,
            );
          });
        },
      },
      { isCancelled: () => run.cancelled },
    );

    // 等派生正文追加与章节入库全部落地
    await queue;

    if (run.cancelled) {
      return;
    }

    // 队列已排空：此时 published 已包含全部封章，清理多余旧章节
    await finishParsedBook(key, sealedCount);
    update(book.id, { status: 'ready', progress: 1, chapters: [...published] }, true);
  } catch (error) {
    if (error instanceof ParseCancelledError || run.cancelled) {
      await queue.catch(() => {});
      // 只有仍处于"已删除"状态才清理：若期间该路径已被重新导入并开始新解析，
      // removed 标记会被 startBookParse 清掉，此时清理会误删新书的数据
      if (removed.has(book.id)) {
        await deleteParsedBook(key).catch(() => {});
        await deleteDerivedText(book.id).catch(() => {});
      }
      return;
    }
    update(
      book.id,
      {
        status: 'error',
        progress: getBookParseState(book.id).progress,
        // 出错时只保留已落盘的章节，避免阅读页读到不存在的正文
        chapters: [...published],
      },
      true,
    );
  }
}
