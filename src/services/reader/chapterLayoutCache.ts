/**
 * 章节排版缓存（阅读页与听书播放器共用）
 *
 * - 同一本书同一章只读取并排版一次，命中的调用共用同一个 Promise（并发也不会重复读盘）。
 * - 只保留最近一次访问的一章，避免把整本正文排版常驻内存。
 * - 读取失败不缓存，允许下次重试。
 */

import type { ShelfBook } from '../../types/book.types';
import type { ParsedChapterSpan } from '../../types/parse.types';
import type { ParagraphLayout } from '../../types/reader.types';
import { layoutChapter } from './chapterLayout';
import { readChapterText } from './chapterReader';

/** 最近一次章节排版缓存项 */
type ChapterLayoutCacheEntry = {
  /** 书籍路径 */
  bookId: string;
  /** 章节字节起点，与章节身份一致 */
  chapterStart: number;
  /** 加载中的排版 Promise：并发调用共享同一次读取 */
  promise: Promise<ParagraphLayout[]>;
};

/** 当前缓存的排版项；null 表示没有缓存 */
let cache: ChapterLayoutCacheEntry | null = null;

/**
 * 读取并排版指定章节。
 *
 * 命中缓存（包括正在加载中的同一章）直接返回原 Promise；
 * 否则读取正文并排版，缓存本次 Promise，失败时清掉缓存。
 */
export function loadChapterLayout(
  book: ShelfBook,
  chapter: ParsedChapterSpan,
): Promise<ParagraphLayout[]> {
  if (
    cache &&
    cache.bookId === book.id &&
    cache.chapterStart === chapter.start
  ) {
    return cache.promise;
  }

  const promise = readChapterText(book, chapter).then(text =>
    layoutChapter(text),
  );
  cache = { bookId: book.id, chapterStart: chapter.start, promise };
  // 失败不缓存：下一次调用允许重新读取
  promise.catch(() => {
    if (cache && cache.promise === promise) {
      cache = null;
    }
  });
  return promise;
}

/** 清空章节排版缓存：停止听书、换书或书被清理时释放引用 */
export function clearChapterLayoutCache(): void {
  cache = null;
}
