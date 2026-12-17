/**
 * 章节正文读取
 *
 * - 正常路径：按章节字节区间直读派生正文 text/{书名}.txt，一次小读拿到本章，
 *   耗时与章节在书中的位置无关，因此冷启动跳到很靠后的章节也很快。
 * - 降级路径：区间不可用（旧数据）或派生正文缺失时，顺序解码原书后按字符偏移切片。
 */

import { TextDecoder } from 'text-encoding';
import { fs } from 'react-native-blob-util';

import type { ShelfBook } from '../../types/book.types';
import type { ParsedChapterSpan } from '../../types/parse.types';
import { findParsedBook } from '../../db/parsedBookRepo';
import { getBookKey } from '../common/bookKey';
import { getDerivedTextPath } from '../common/parse/derivedText';
import { createStreamNormalizer, decodeFile } from '../common/parse/textDecoder';

/** 派生正文固定为 UTF-8 */
const UTF8_LABEL = 'utf-8';

/**
 * 去掉本章开头的标题行，只留正文。
 *
 * 字节区间从标题行开始，而 contentStart 与 start 的差值正好是标题行（含换行）的字符数。
 */
function stripTitle(text: string, chapter: ParsedChapterSpan): string {
  const titleLength = chapter.contentStart - chapter.start;
  return titleLength > 0 ? text.slice(titleLength) : text;
}

/** 从派生正文按字节区间直读本章；文件缺失或读取失败返回 null，交给降级路径 */
async function readDerivedChapter(
  book: ShelfBook,
  chapter: ParsedChapterSpan,
): Promise<string | null> {
  const path = getDerivedTextPath(book.id);
  try {
    if (!(await fs.exists(path))) {
      return null;
    }
    const raw = await fs.read(path, {
      position: chapter.cacheStart,
      length: chapter.cacheEnd - chapter.cacheStart,
      encoding: 'utf8',
    });
    // 编码固定时原生返回字符串；个别平台实现可能返回字节，这里一并兼容
    const text =
      typeof raw === 'string' ? raw : new TextDecoder(UTF8_LABEL).decode(raw);
    return stripTitle(text, chapter);
  } catch {
    return null;
  }
}

/** 降级：顺序解码原书后按字符偏移切片；没有解析记录说明编码未知，无法解码 */
async function readSourceChapter(
  book: ShelfBook,
  chapter: ParsedChapterSpan,
): Promise<string> {
  const stat = await fs.stat(book.id);
  const parsed = await findParsedBook(
    getBookKey(book.id),
    stat.size,
    stat.lastModified,
  );
  if (!parsed) {
    throw new Error('这本书还没有可用的解析记录');
  }
  const raw = await decodeFile(book.id, stat.size, parsed.encoding);
  // 章节偏移基于规范化文本（去 BOM、换行归一为 \n）；降级路径也要做同样的归一
  const normalizer = createStreamNormalizer();
  const normalized = `${normalizer.push(raw)}${normalizer.flush()}`;
  return normalized.slice(chapter.contentStart, chapter.end);
}

/** 读取一章正文：优先派生正文，缺失时回退原书解码 */
export async function readChapterText(
  book: ShelfBook,
  chapter: ParsedChapterSpan,
): Promise<string> {
  if (chapter.cacheEnd > chapter.cacheStart) {
    const derived = await readDerivedChapter(book, chapter);
    if (derived !== null) {
      return derived;
    }
  }
  return readSourceChapter(book, chapter);
}
