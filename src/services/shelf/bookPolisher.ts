/**
 * 自动精校 IO 编排
 *
 * - 源书只读：只对源路径执行 stat / read，不做任何写入或数据库操作。
 * - 输出新书：在 books 目录写入 UTF-8 新文件，命名 {原名}_精校版.txt，
 *   重名由 getTargetPath 追加序号避让，绝不会覆盖源书或旧精校版。
 * - 失败清理：写入过程中出错会删除目标半成品，不留下脏条目。
 */

import { fs } from 'react-native-blob-util';

import type { ShelfBook } from '../../types/book.types';
import { getBookKey } from '../common/bookKey';
import { detectEncoding } from '../common/parse/encodingDetector';
import { decodeFile } from '../common/parse/textDecoder';
import { ensureBooksDir, getTargetPath } from './booksDir';
import { formatFileSize } from './formatFileSize';
import { POLISH_SUFFIX } from './polish/polish.constants';
import { polishText } from './polish/polishText';
import type { PolishResult } from './polish/types/polish.types';

/** 文件头采样大小：128KB，与解析链路的编码识别保持一致 */
const SAMPLE_SIZE = 128 * 1024;

/** 写入分块大小：64KB，避免一次性写入超大字符串 */
const WRITE_CHUNK_SIZE = 64 * 1024;

/**
 * 按 UTF-8 写入整份文本。
 *
 * 先建空文件再分块追加；切块点避开代理对中间，避免产生乱码。
 */
async function writeUtf8File(target: string, text: string): Promise<void> {
  await fs.writeFile(target, '', 'utf8');

  let offset = 0;
  while (offset < text.length) {
    let end = Math.min(offset + WRITE_CHUNK_SIZE, text.length);
    if (end < text.length) {
      const code = text.charCodeAt(end - 1);
      // 切点前是高位代理时把该字符留到下一块
      if (code >= 0xd800 && code <= 0xdbff) {
        end -= 1;
      }
    }
    if (end <= offset) {
      end = offset + 1;
    }
    await fs.appendFile(target, text.slice(offset, end), 'utf8');
    offset = end;
  }
}

/** 读取并解码源书全文（编码识别与解码复用解析链路的同一套实现） */
async function readSourceText(book: ShelfBook): Promise<string> {
  let size: number;
  try {
    const stat = await fs.stat(book.id);
    size = stat.size;
  } catch {
    throw new Error('读取文件失败，请稍后重试');
  }

  if (size <= 0) {
    throw new Error('书籍内容为空，无法精校');
  }

  let raw: string;
  try {
    const head = await fs.read(book.id, {
      position: 0,
      length: Math.min(size, SAMPLE_SIZE),
      encoding: 'bytes',
    });
    const encoding = detectEncoding(head);
    raw = await decodeFile(book.id, size, encoding);
  } catch {
    throw new Error('读取文件失败，请稍后重试');
  }

  return raw;
}

/**
 * 对一本书执行自动精校并另存为新书。
 *
 * 只读源书、只写新文件；新书尚未解析，由调用方决定何时启动解析与刷新书架。
 */
export async function polishBookCopy(book: ShelfBook): Promise<PolishResult> {
  const raw = await readSourceText(book);
  const { text, stats } = polishText(raw, book.name);

  if (text.trim().length === 0) {
    throw new Error('书籍内容为空，无法精校');
  }

  await ensureBooksDir();
  // getTargetPath 自动避让重名：源书名_精校版.txt 已存在时追加 (1)、(2)
  const target = await getTargetPath(`${book.name}${POLISH_SUFFIX}.txt`);

  let newSize = 0;
  try {
    await writeUtf8File(target, text);
    const stat = await fs.stat(target);
    newSize = stat.size;
  } catch {
    // 写入或读取新文件信息失败：清掉半成品，避免书架出现坏条目
    await fs.unlink(target).catch(() => {});
    throw new Error('精校失败，请稍后重试');
  }

  return {
    book: {
      id: target,
      // 书名沿用书架规则：新文件名去 .txt
      name: getBookKey(target),
      sizeText: formatFileSize(newSize),
    },
    stats,
  };
}
