/**
 * 流式解析 API 类型
 *
 * - 只服务 services/common/parse 下的解析编排与解析状态仓库。
 * - 解析产物只通过回调交付，返回值不承载结果，
 *   避免再拼一份全文与章节表。
 */

import type { BookEncoding } from '../../../../types/book.types';
import type {
  ParsedChapter,
  ParsedChapterSpan,
} from '../../../../types/parse.types';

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

/** 增量分章器：喂入文本块，返回本次能够确定的完整章节 */
export type ChapterScanner = {
  /** 喂入一块规范化文本，返回本次封章的完整章节 */
  push(chunk: string): ParsedChapter[];
  /** 文本结束后封最后一章；空文本返回整书兜底一章 */
  finish(): ParsedChapter[];
};

/** 派生正文写入器：顺序追加，保证文件内容与章节字节区间一致 */
export type DerivedTextWriter = {
  /** 追加一段规范化文本；空串直接跳过 */
  write(chunk: string): Promise<void>;
};

/** 流式规范化器：分块剥掉文件头 BOM，并把换行统一为 \n */
export type StreamNormalizer = {
  /** 喂入一块解码文本，返回已规范化的部分（可能为空串） */
  push(chunk: string): string;
  /** 文本结束时取出挂起的换行，可能为空串 */
  flush(): string;
};

/** 单次解析的运行标记：取消后流式回调立刻停手 */
export type ParseRunState = {
  /** 是否已请求取消 */
  cancelled: boolean;
};
