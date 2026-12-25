/**
 * 音频下载记录仓储
 *
 * - 只存「已下载完成」的句子：主键与阅读 / 听书的分句索引一致（书键 + 章起点 + 句序号）。
 * - 只存扩展名，文件名由章节起点 + 句序号 + 扩展名推导（规则在 audioPaths 一处）。
 * - 只做 SQL 读写与字段映射；文件删除、内存队列状态在 services/audio 处理。
 * - 删书时记录由 books 外键级联清理，无需显式删表。
 */

import type {
  AudioBookStat,
  AudioDownloadRecord,
} from '../types/audio.types';
import { getDb } from './index';

/** 写入或覆盖一条下载记录：重新生成时同键覆盖扩展名、引擎、大小与时间 */
const UPSERT_SQL = `INSERT INTO audio_downloads
    (book_key, chapter_start, sentence_index, extension, engine_id, file_size, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?)
   ON CONFLICT(book_key, chapter_start, sentence_index) DO UPDATE SET
     extension = excluded.extension,
     engine_id = excluded.engine_id,
     file_size = excluded.file_size,
     created_at = excluded.created_at;`;

/** 把数据库行映射为下载记录 */
function mapRow(row: Record<string, unknown>): AudioDownloadRecord {
  return {
    bookKey: String(row.book_key),
    chapterStart: Number(row.chapter_start),
    sentenceIndex: Number(row.sentence_index),
    extension: String(row.extension),
    engineId: String(row.engine_id),
    fileSize: Number(row.file_size),
    createdAt: Number(row.created_at),
  };
}

/** 写入或覆盖一条下载记录（文件落盘后再调用，顺序：文件 → 数据库） */
export async function upsertAudioDownload(
  record: AudioDownloadRecord,
): Promise<void> {
  const db = await getDb();
  await db.execute(UPSERT_SQL, [
    record.bookKey,
    record.chapterStart,
    record.sentenceIndex,
    record.extension,
    record.engineId,
    record.fileSize,
    record.createdAt,
  ]);
}

/** 读取一本书的全部下载记录，按章节与句序升序 */
export async function listBookDownloads(
  bookKey: string,
): Promise<AudioDownloadRecord[]> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT book_key, chapter_start, sentence_index, extension, engine_id, file_size, created_at
     FROM audio_downloads
     WHERE book_key = ?
     ORDER BY chapter_start ASC, sentence_index ASC;`,
    [bookKey],
  );
  return result.rows.map(row => mapRow(row as Record<string, unknown>));
}

/** 读取单句下载记录；没有记录时返回 null（音频播放引擎按此判断是否已下载） */
export async function findSentenceDownload(
  bookKey: string,
  chapterStart: number,
  sentenceIndex: number,
): Promise<AudioDownloadRecord | null> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT book_key, chapter_start, sentence_index, extension, engine_id, file_size, created_at
     FROM audio_downloads
     WHERE book_key = ? AND chapter_start = ? AND sentence_index = ?;`,
    [bookKey, chapterStart, sentenceIndex],
  );
  const row = result.rows[0];
  return row ? mapRow(row as Record<string, unknown>) : null;
}

/** 删除单句下载记录 */
export async function deleteSentenceDownload(
  bookKey: string,
  chapterStart: number,
  sentenceIndex: number,
): Promise<void> {
  const db = await getDb();
  await db.execute(
    `DELETE FROM audio_downloads
     WHERE book_key = ? AND chapter_start = ? AND sentence_index = ?;`,
    [bookKey, chapterStart, sentenceIndex],
  );
}

/** 删除整章下载记录 */
export async function deleteChapterDownloads(
  bookKey: string,
  chapterStart: number,
): Promise<void> {
  const db = await getDb();
  await db.execute(
    `DELETE FROM audio_downloads
     WHERE book_key = ? AND chapter_start = ?;`,
    [bookKey, chapterStart],
  );
}

/** 删除整本书的下载记录；文件目录由调用方（audioLibrary）先行删除 */
export async function deleteBookDownloads(bookKey: string): Promise<void> {
  const db = await getDb();
  await db.execute('DELETE FROM audio_downloads WHERE book_key = ?;', [
    bookKey,
  ]);
}

/** 清空全部下载记录；下载目录由调用方（audioLibrary）先行删除 */
export async function clearAllDownloads(): Promise<void> {
  const db = await getDb();
  await db.execute('DELETE FROM audio_downloads;');
}

/** 按书统计已下载句数与占用字节数，供设置页「缓存管理」展示 */
export async function getAudioBookStats(): Promise<AudioBookStat[]> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT book_key, COUNT(*) AS count, SUM(file_size) AS total_size
     FROM audio_downloads
     GROUP BY book_key
     ORDER BY total_size DESC;`,
  );
  return result.rows.map(row => ({
    bookKey: String(row.book_key),
    count: Number(row.count),
    totalSize: Number(row.total_size ?? 0),
  }));
}
