/**
 * 阅读进度读写
 *
 * - 每本书只保留一条“章 + 句”锚点，进入阅读页时读取，滚动 / 跳章时覆盖。
 * - 只做 SQL 组装，不处理去抖与异常；异常由调用方决定是否静默。
 */

import type { ReadingAnchor } from '../types/reader.types';
import { getDb } from './index';

/** 同一本书重复保存时覆盖旧锚点 */
const UPSERT_SQL = `INSERT INTO reading_progress
  (book_key, chapter_start, chapter_index, sentence_index, updated_at)
  VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(book_key) DO UPDATE SET
    chapter_start = excluded.chapter_start,
    chapter_index = excluded.chapter_index,
    sentence_index = excluded.sentence_index,
    updated_at = excluded.updated_at;`;

/**
 * 读取一本书的阅读进度。
 *
 * @returns 没有记录时返回 null
 */
export async function loadReadingProgress(
  bookKey: string,
): Promise<ReadingAnchor | null> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT chapter_start, chapter_index, sentence_index
     FROM reading_progress WHERE book_key = ?;`,
    [bookKey],
  );
  const row = result.rows[0];
  if (!row) {
    return null;
  }
  return {
    chapterStart: Number(row.chapter_start),
    chapterIndex: Number(row.chapter_index),
    sentenceIndex: Number(row.sentence_index),
  };
}

/** 保存一本书的阅读进度，始终覆盖旧值 */
export async function saveReadingProgress(
  bookKey: string,
  anchor: ReadingAnchor,
): Promise<void> {
  const db = await getDb();
  await db.execute(UPSERT_SQL, [
    bookKey,
    anchor.chapterStart,
    anchor.chapterIndex,
    anchor.sentenceIndex,
    Date.now(),
  ]);
}
