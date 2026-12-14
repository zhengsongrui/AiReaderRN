/**
 * 书架扫描
 *
 * 只扫描 books 目录并生成书架条目，不读正文、不解析编码。
 */

import { fs } from 'react-native-blob-util';

import type { ShelfBook } from '../../types/book.types';
import { getBookKey } from '../common/bookKey';
import { BOOKS_DIR, ensureBooksDir } from './booksDir';
import { formatFileSize } from './formatFileSize';

/** 扫描 books 目录，生成书架列表 */
export async function listShelfBooks(): Promise<ShelfBook[]> {
  await ensureBooksDir();
  const files = await fs.ls(BOOKS_DIR, { stats: true });
  return files
    .filter(file => file.type === 'file' && /\.txt$/i.test(file.filename))
    .map(file => ({
      id: file.path,
      // 书名复用书籍键规则（文件名去掉 .txt）
      name: getBookKey(file.path),
      sizeText: formatFileSize(file.size),
    }));
}
