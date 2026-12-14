/**
 * 书签读写
 *
 * - 定位键与阅读进度一致：书键 + 章起点 + 句序号。
 * - 章节标题与句摘要是收藏时的快照，列表展示无需再读正文。
 * - 主键保证同一章同一句只保留一条书签。
 */

import type {
  BookmarkInput,
  BookmarkRecord,
} from '../types/bookmark.types';
import { getDb } from './index';

/** 读取一本书的全部书签，按章节与句序升序 */
export async function listBookmarks(
  bookKey: string,
): Promise<BookmarkRecord[]> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT chapter_start, sentence_index, chapter_title, excerpt, created_at
     FROM bookmarks
     WHERE book_key = ?
     ORDER BY chapter_start ASC, sentence_index ASC;`,
    [bookKey],
  );
  return result.rows.map(row => ({
    chapterStart: Number(row.chapter_start),
    sentenceIndex: Number(row.sentence_index),
    chapterTitle: row.chapter_title as string,
    excerpt: row.excerpt as string,
    createdAt: Number(row.created_at),
  }));
}

/** 新增书签；同一章同一句重复收藏时忽略 */
export async function addBookmark(
  bookKey: string,
  input: BookmarkInput,
): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT OR IGNORE INTO bookmarks
      (book_key, chapter_start, sentence_index, chapter_title, excerpt, created_at)
     VALUES (?, ?, ?, ?, ?, ?);`,
    [
      bookKey,
      input.chapterStart,
      input.sentenceIndex,
      input.chapterTitle,
      input.excerpt,
      Date.now(),
    ],
  );
}

/** 删除指定章、指定句的书签 */
export async function removeBookmark(
  bookKey: string,
  chapterStart: number,
  sentenceIndex: number,
): Promise<void> {
  const db = await getDb();
  await db.execute(
    `DELETE FROM bookmarks
     WHERE book_key = ? AND chapter_start = ? AND sentence_index = ?;`,
    [bookKey, chapterStart, sentenceIndex],
  );
}
