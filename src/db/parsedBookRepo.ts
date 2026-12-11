/**
 * 解析结果读写
 *
 * - books 表存缓存校验信息（大小 / 修改时间 / 编码）与解析完成标记。
 * - chapters 表存章节索引与派生正文中的字节区间。
 * - 流式解析过程中按章增量 upsert，只写已经封章的章节。
 */

import type { SQLBatchTuple } from '@op-engineering/op-sqlite';

import type { BookEncoding, ParsedChapterSpan } from '../types/book';
import { getDb } from './index';

/** 命中缓存时返回的信息 */
export type ParsedBookRecord = {
  /** 解析时识别出的编码 */
  encoding: BookEncoding;
};

/** 写入 books 表所需的文件元信息 */
export type ParsedBookMeta = {
  /** 书籍键：文件名去掉 .txt */
  key: string;
  /** 源文件绝对路径 */
  path: string;
  /** 源文件大小 */
  size: number;
  /** 源文件最后修改时间，毫秒 */
  mtime: number;
};

/** 解析开始时的入参：元信息 + 识别出的编码 */
export type BeginParsedBookInput = ParsedBookMeta & {
  /** 识别出的编码 */
  encoding: BookEncoding;
};

/** 章节增量写入语句：同一 idx 重复写入时覆盖 */
const UPSERT_CHAPTER_SQL = `INSERT INTO chapters
  (book_key, idx, title, start, content_start, end_offset, cache_start, cache_end)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(book_key, idx) DO UPDATE SET
    title = excluded.title,
    start = excluded.start,
    content_start = excluded.content_start,
    end_offset = excluded.end_offset,
    cache_start = excluded.cache_start,
    cache_end = excluded.cache_end;`;

/**
 * 查询缓存：只有大小、修改时间都与当前文件一致且解析完整才算命中。
 * 未命中或数据库异常都返回 null，由调用方重新解析。
 */
export async function findParsedBook(
  key: string,
  size: number,
  mtime: number,
): Promise<ParsedBookRecord | null> {
  const db = await getDb();
  const result = await db.execute(
    'SELECT encoding FROM books WHERE key = ? AND size = ? AND mtime = ? AND complete = 1;',
    [key, size, mtime],
  );
  const row = result.rows[0];
  if (!row) {
    return null;
  }
  return { encoding: row.encoding as BookEncoding };
}

/**
 * 解析开始：先写入未完成标记。
 *
 * 即使解析中途退出，下次也不会被当成缓存命中，仍会重新解析。
 */
export async function beginParsedBook(
  input: BeginParsedBookInput,
): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO books (key, path, size, mtime, encoding, parsed_at, complete)
     VALUES (?, ?, ?, ?, ?, ?, 0)
     ON CONFLICT(key) DO UPDATE SET
       path = excluded.path,
       size = excluded.size,
       mtime = excluded.mtime,
       encoding = excluded.encoding,
       parsed_at = excluded.parsed_at,
       complete = 0;`,
    [
      input.key,
      input.path,
      input.size,
      input.mtime,
      input.encoding,
      Date.now(),
    ],
  );
}

/** 写入一个已封章的章节及其字节区间 */
export async function saveSealedChapter(
  bookKey: string,
  index: number,
  chapter: ParsedChapterSpan,
): Promise<void> {
  const db = await getDb();
  await db.execute(UPSERT_CHAPTER_SQL, [
    bookKey,
    index,
    chapter.title,
    chapter.start,
    chapter.contentStart,
    chapter.end,
    chapter.cacheStart,
    chapter.cacheEnd,
  ]);
}

/**
 * 解析完成：置完成标记，并清掉上次解析残留的多余章节。
 *
 * 重解析后章节数可能变少，不清理会留下指向已不存在正文的旧章节。
 */
export async function finishParsedBook(
  bookKey: string,
  chapterCount: number,
): Promise<void> {
  const db = await getDb();
  const commands: SQLBatchTuple[] = [
    [
      'UPDATE books SET complete = 1, parsed_at = ? WHERE key = ?;',
      [Date.now(), bookKey],
    ],
    [
      'DELETE FROM chapters WHERE book_key = ? AND idx >= ?;',
      [bookKey, chapterCount],
    ],
  ];
  await db.executeBatch(commands);
}

/** 读取一本书的全部章节索引（含派生正文字节区间），按 idx 升序 */
export async function loadChapters(
  bookKey: string,
): Promise<ParsedChapterSpan[]> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT title, start, content_start, end_offset, cache_start, cache_end
     FROM chapters WHERE book_key = ? ORDER BY idx ASC;`,
    [bookKey],
  );
  return result.rows.map(row => ({
    title: row.title as string,
    start: Number(row.start),
    contentStart: Number(row.content_start),
    end: Number(row.end_offset),
    cacheStart: Number(row.cache_start),
    cacheEnd: Number(row.cache_end),
  }));
}

/** 删除一本书的解析记录；chapters 由外键级联清理 */
export async function deleteParsedBook(key: string): Promise<void> {
  const db = await getDb();
  await db.execute('DELETE FROM books WHERE key = ?;', [key]);
}
