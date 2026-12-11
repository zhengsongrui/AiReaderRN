/**
 * 派生正文（规范化 UTF-8 全文）
 *
 * - 与用户原书分目录保存：books/ 存原书，text/ 存派生正文。
 * - 解析时顺序追加写入，章节字节区间与文件内容天然对齐。
 * - 原书删除或缓存失效时，派生正文可以随时重建。
 */

import { fs } from 'react-native-blob-util';

import { getBookKey } from './booksDir';

/** 派生正文目录：应用私有文档目录下的 text 子目录 */
export const DERIVED_TEXT_DIR = `${fs.dirs.DocumentDir}/text`;

/** 由原书路径取派生正文路径：text/{书名}.txt */
export function getDerivedTextPath(filePath: string): string {
  return `${DERIVED_TEXT_DIR}/${getBookKey(filePath)}.txt`;
}

/** 派生正文写入器：顺序追加，保证文件内容与章节字节区间一致 */
export type DerivedTextWriter = {
  /** 追加一段规范化文本；空串直接跳过 */
  write(chunk: string): Promise<void>;
};

/**
 * 创建（并清空）一本书的派生正文，返回追加写入器。
 *
 * 先清空再追加，保证每次解析都对应一份全新的派生正文，
 * 中途失败留下的半截文件不会与本次结果混在一起。
 */
export async function createDerivedTextWriter(
  filePath: string,
): Promise<DerivedTextWriter> {
  if (!(await fs.exists(DERIVED_TEXT_DIR))) {
    await fs.mkdir(DERIVED_TEXT_DIR);
  }

  const target = getDerivedTextPath(filePath);
  await fs.writeFile(target, '', 'utf8');

  return {
    write(chunk: string): Promise<void> {
      if (chunk.length === 0) {
        return Promise.resolve();
      }
      return fs.appendFile(target, chunk, 'utf8').then(() => undefined);
    },
  };
}

/** 删除一本书的派生正文；文件不存在时由调用方忽略异常 */
export async function deleteDerivedText(filePath: string): Promise<void> {
  await fs.unlink(getDerivedTextPath(filePath));
}
