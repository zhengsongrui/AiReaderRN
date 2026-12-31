/**
 * 书架 · 源书整本解码读取
 *
 * - 本机精校与 AI 精校共用：先取文件头采样识别编码，再流式解码为 Unicode 文本。
 * - 编码识别与解码全部复用解析链路的同一套实现，口径与阅读页一致。
 * - 源书只读：不做任何写入或数据库操作。
 */

import { fs } from 'react-native-blob-util';

import type { ShelfBook } from '../../types/book.types';
import { detectEncoding } from '../common/parse/encodingDetector';
import { decodeFile } from '../common/parse/textDecoder';

/** 文件头采样大小：128KB，与解析链路的编码识别保持一致 */
const SAMPLE_SIZE = 128 * 1024;

/**
 * 读取并解码整本源书。
 *
 * 文件读不到或为空时抛出可直接展示给用户的错误文案。
 * @param book 书架条目（id 为绝对路径）
 */
export async function readBookText(book: ShelfBook): Promise<string> {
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

  try {
    const head = await fs.read(book.id, {
      position: 0,
      length: Math.min(size, SAMPLE_SIZE),
      encoding: 'bytes',
    });
    const encoding = detectEncoding(head);
    return await decodeFile(book.id, size, encoding);
  } catch {
    throw new Error('读取文件失败，请稍后重试');
  }
}
