/**
 * TXT 解析编排（流式）
 *
 * 把编码识别、分块解码、跨块规范化、增量分章串成一次解析：
 * - 每解出一块就回调文本，供上层顺序写入派生正文；
 * - 每封一章就回调章节与字节区间，供上层边解析边入库；
 * - 解析产物只通过回调交付，返回值不承载结果，避免再拼一份全文与章节表。
 */

import { TextEncoder } from 'text-encoding';
import { fs } from 'react-native-blob-util';

import type {
  BookEncoding,
  ParsedChapter,
  ParsedChapterSpan,
} from '../../types/book';
import { createChapterScanner } from './chapterIndexBuilder';
import { detectEncoding } from './encodingDetector';
import { createDecoder, createStreamNormalizer } from './textDecoder';

/** 文件头采样大小：128KB，足够覆盖常见小说的开头内容 */
const SAMPLE_SIZE = 128 * 1024;

/** 每次读取的字节数：64KB，避免一次性读入整本 */
const CHUNK_SIZE = 64 * 1024;

/** 派生正文的 UTF-8 编码器：与写文件时的编码一致，字节区间可直接用于读盘 */
const encoder = new TextEncoder();

/** 解析被调用方主动中断（例如书籍已删除） */
export class ParseCancelledError extends Error {
  constructor() {
    super('解析已取消');
    this.name = 'ParseCancelledError';
  }
}

/** 流式解析的回调集合 */
export type ParseStreamHandlers = {
  /** 解析进度（0 到 1） */
  onProgress?: (progress: number) => void;
  /** 识别出编码后回调一次，早于任何文本块与章节回调 */
  onEncoding?: (encoding: BookEncoding) => void;
  /** 每解出一块规范化文本回调一次，按顺序拼接即为全文 */
  onTextChunk?: (chunk: string) => void;
  /** 每封一章回调一次，含派生正文中的字节区间 */
  onChapterSealed?: (chapter: ParsedChapterSpan) => void;
};

/** 流式解析选项 */
export type ParseStreamOptions = {
  /** 返回 true 时立刻中断解析并抛出 ParseCancelledError */
  isCancelled?: () => boolean;
};

/**
 * 流式解析一本私有 TXT。
 *
 * 回调顺序约定：onEncoding → (onTextChunk / onChapterSealed)*，全部回调完成后解析结束。
 * 同一块内先回调文本再回调章节，保证章节区间指向的正文已经产出。
 */
export async function parseBookFileStream(
  filePath: string,
  bookName: string,
  handlers: ParseStreamHandlers,
  options: ParseStreamOptions = {},
): Promise<void> {
  // 解析开始：进度归零
  handlers.onProgress?.(0);

  let size: number;

  try {
    const stat = await fs.stat(filePath);
    size = stat.size;
  } catch {
    throw new Error('读取文件失败，请稍后重试');
  }

  // 读取文件头采样，用于识别编码
  const sampleLength = Math.min(size, SAMPLE_SIZE);
  let head: Uint8Array;

  try {
    head =
      sampleLength > 0
        ? await fs.read(filePath, {
            position: 0,
            length: sampleLength,
            encoding: 'bytes',
          })
        : new Uint8Array(0);
  } catch {
    throw new Error('读取文件失败，请稍后重试');
  }

  // 文件头采样完成，编码识别前先推进到 5%
  handlers.onProgress?.(0.05);

  const encoding = detectEncoding(head);
  handlers.onEncoding?.(encoding);

  const decoder = createDecoder(encoding);
  const normalizer = createStreamNormalizer();
  const scanner = createChapterScanner(bookName);

  /** 规范化后的全文，同时用于字符偏移切片与字节区间换算 */
  let text = '';

  // 已统计过字节的字符位置与累计字节数，用于把字符偏移换算成派生正文字节区间
  let charCursor = 0;
  let byteCursor = 0;

  /** 把刚封章的章节转成带字节区间的形式；章节按顺序封章，可单遍推进游标 */
  const toSpan = (chapter: ParsedChapter): ParsedChapterSpan => {
    // 章与章之间可能有未分章的空行间隙，先补上这段字节
    byteCursor += encoder.encode(text.slice(charCursor, chapter.start)).length;
    charCursor = chapter.start;
    const cacheStart = byteCursor;
    byteCursor += encoder.encode(text.slice(chapter.start, chapter.end)).length;
    charCursor = chapter.end;
    return { ...chapter, cacheStart, cacheEnd: byteCursor };
  };

  /** 接上一段规范化文本，并同步推进分章 */
  const consume = (chunk: string): void => {
    if (chunk.length === 0) {
      return;
    }
    text += chunk;
    handlers.onTextChunk?.(chunk);
    for (const chapter of scanner.push(chunk)) {
      handlers.onChapterSealed?.(toSpan(chapter));
    }
  };

  let position = 0;

  while (position < size) {
    if (options.isCancelled?.()) {
      throw new ParseCancelledError();
    }

    const length = Math.min(CHUNK_SIZE, size - position);
    const bytes = await fs.read(filePath, {
      position,
      length,
      encoding: 'bytes',
    });

    // 文件在读取过程中被截断时提前结束，避免死循环
    if (bytes.length === 0) {
      break;
    }

    consume(normalizer.push(decoder.decode(bytes, { stream: true })));
    position += bytes.length;

    // 解码阶段占 0.05 - 0.90 的进度区间
    handlers.onProgress?.(0.05 + (position / size) * 0.85);
  }

  // 取出解码器缓存的尾部，以及规范化器挂起的换行
  consume(normalizer.push(decoder.decode()));
  consume(normalizer.flush());

  if (options.isCancelled?.()) {
    throw new ParseCancelledError();
  }

  handlers.onProgress?.(0.9);

  // 文本结束：封最后一章（或产出整书兜底一章）
  for (const chapter of scanner.finish()) {
    handlers.onChapterSealed?.(toSpan(chapter));
  }
}
