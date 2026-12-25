/**
 * 书架删除
 *
 * 删除原书文件，并清理派生正文、解析记录与已下载音频；书架刷新与内存状态由调用方处理。
 * 章节索引与音频下载记录都通过 books 表的外键级联删除。
 */

import { fs } from 'react-native-blob-util';

import { deleteParsedBook } from '../../db/parsedBookRepo';
import { deleteBookAudio } from '../audio/audioLibrary';
import { getBookKey } from '../common/bookKey';
import { deleteDerivedText } from '../common/parse/derivedText';

/** 删除一本书的原书、派生正文与解析记录；删原书失败时抛出可展示的错误文案 */
export async function deleteBook(bookId: string): Promise<void> {
  try {
    await fs.unlink(bookId);
  } catch {
    throw new Error('删除失败，请稍后重试');
  }

  // 原书已删除，派生正文、已下载音频与数据库记录尽力清理，失败也不阻塞书架刷新
  await Promise.all([
    deleteParsedBook(getBookKey(bookId)).catch(() => {}),
    deleteDerivedText(bookId).catch(() => {}),
    deleteBookAudio(bookId).catch(() => {}),
  ]);
}
