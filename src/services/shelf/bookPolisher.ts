/**
 * 本机精校 IO 编排
 *
 * - 源书只读：只对源路径执行 stat / read，不做任何写入或数据库操作。
 * - 输出新书：在 books 目录写入 UTF-8 新文件，命名 {原名}_本机精校版.txt，
 *   重名由 getTargetPath 追加序号避让，绝不会覆盖源书或旧精校版。
 * - 失败清理：写入过程中出错或用户取消会删除目标半成品，不留下脏条目。
 * - 分片执行：规则计算按分片异步让出主线程，写入按块追加并在每块前检查取消。
 */

import { fs } from 'react-native-blob-util';

import type { ShelfBook } from '../../types/book.types';
import { getBookKey } from '../common/bookKey';
import { ensureBooksDir, getTargetPath } from './booksDir';
import { formatFileSize } from './formatFileSize';
import { POLISH_SUFFIX } from './polish/polish.constants';
import { polishText } from './polish/polishText';
import { createRunContext, PolishCancelledError } from './polish/sliceRunner';
import type {
  PolishResult,
  PolishRunHooks,
} from './polish/types/polish.types';
import { readBookText } from './readBookText';

/** 写入分块大小：256KB，减少原生调用次数，同时避免一次性写入超大字符串 */
const WRITE_CHUNK_SIZE = 256 * 1024;

/**
 * 按 UTF-8 写入整份文本。
 *
 * 先建空文件再分块追加；切块点避开代理对中间，避免产生乱码；
 * 每块写入前检查取消，用户取消时立刻停下并交由调用方清理半成品。
 */
async function writeUtf8File(
  target: string,
  text: string,
  ensureActive?: () => void,
): Promise<void> {
  await fs.writeFile(target, '', 'utf8');

  let offset = 0;
  while (offset < text.length) {
    ensureActive?.();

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

/**
 * 对一本书执行本机精校并另存为新书。
 *
 * 只读源书、只写新文件；新书尚未解析，由调用方决定何时启动解析与刷新书架。
 * 规则计算会分片让出主线程，`hooks` 可用于上报进度与取消。
 */
export async function polishBookCopy(
  book: ShelfBook,
  hooks: PolishRunHooks = {},
): Promise<PolishResult> {
  const ctx = createRunContext(hooks);

  // 源文本只在精校阶段需要：用完立刻置空，避免与行数组 / 结果同时占用一份全文内存
  // 解码由共用 readBookText 完成：与 AI 精校、解析链路同一套编码识别口径
  let raw = await readBookText(book);
  const polished = await polishText(raw, book.name, {}, hooks);
  raw = '';
  const { text, stats } = polished;

  if (text.trim().length === 0) {
    throw new Error('书籍内容为空，无法精校');
  }

  await ensureBooksDir();
  // getTargetPath 自动避让重名：源书名_本机精校版.txt 已存在时追加 (1)、(2)
  const target = await getTargetPath(`${book.name}${POLISH_SUFFIX}.txt`);

  let newSize = 0;
  try {
    await writeUtf8File(target, text, ctx.ensureActive);
    const stat = await fs.stat(target);
    newSize = stat.size;
  } catch (error) {
    // 写入失败或被取消：清掉半成品，避免书架出现坏条目
    await fs.unlink(target).catch(() => {});
    if (error instanceof PolishCancelledError) {
      throw error;
    }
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
