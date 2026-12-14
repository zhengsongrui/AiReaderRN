/**
 * TXT 导入
 *
 * 选择文件后直接复制进 books 目录，复制失败清理残留。
 */

import { fs } from 'react-native-blob-util';

import type { ShelfBook } from '../../types/book.types';
import { getBookKey } from '../common/bookKey';
import { ensureBooksDir, getTargetPath } from './booksDir';
import { formatFileSize } from './formatFileSize';
import { pickTxtFile } from './txtPicker';

/** 选择 TXT 并复制进 books 目录；返回新书条目，用户取消时返回 null */
export async function importBookFromPicker(): Promise<ShelfBook | null> {
  const picked = await pickTxtFile();
  if (!picked) {
    return null;
  }

  if (!picked.name || !/\.txt$/i.test(picked.name)) {
    throw new Error('请选择 TXT 格式的小说文件');
  }

  await ensureBooksDir();
  const target = await getTargetPath(picked.name);
  try {
    await fs.cp(picked.uri, target);
  } catch {
    // 复制失败时清掉可能产生的半截文件
    await fs.unlink(target).catch(() => {});
    throw new Error('导入失败，请稍后重试');
  }

  // 复制成功后读取目标文件大小，构造新书条目交给页面
  try {
    const stat = await fs.stat(target);
    return {
      id: target,
      // 书名取目标文件键（文件名去掉 .txt），保留同名序号
      name: getBookKey(target),
      sizeText: formatFileSize(stat.size),
    };
  } catch {
    // 读不到文件信息时删除刚复制的文件，避免留下无法展示的条目
    await fs.unlink(target).catch(() => {});
    throw new Error('导入失败，请稍后重试');
  }
}
