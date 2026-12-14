/**
 * 书架私有目录与目标路径
 *
 * 只负责目录位置、目录创建与重名路径避让，不涉及读取与导入。
 * 书籍键属于跨场景纯函数，已移到 common/bookKey.ts。
 */

import { fs } from 'react-native-blob-util';

/** 书架正文目录：应用私有文档目录下的 books 子目录 */
export const BOOKS_DIR = `${fs.dirs.DocumentDir}/books`;

/** 确保 books 目录存在 */
export async function ensureBooksDir(): Promise<void> {
  if (!(await fs.exists(BOOKS_DIR))) {
    await fs.mkdir(BOOKS_DIR);
  }
}

/** 生成不冲突的目标路径；同名依次追加 (1)、(2) */
export async function getTargetPath(fileName: string): Promise<string> {
  const baseName = fileName.replace(/\.txt$/i, '');
  let target = `${BOOKS_DIR}/${baseName}.txt`;
  let index = 1;
  while (await fs.exists(target)) {
    target = `${BOOKS_DIR}/${baseName} (${index}).txt`;
    index += 1;
  }
  return target;
}
