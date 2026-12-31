/**
 * 本机精校类型
 *
 * - 纯函数产物、规则处理器产物与 IO 编排结果。
 * - 只服务精校分支模块，放在本模块的 types 目录。
 */

import type { ShelfBook } from '../../../../types/book.types';

/** 精校运行钩子：进度、取消与让出主线程的方式，全部可选 */
export type PolishRunHooks = {
  /** 全局进度回调，取值 0-1 */
  onProgress?: (value: number) => void;
  /** 取消检查：返回 true 时下一个分片立刻中止并抛出 PolishCancelledError */
  isCancelled?: () => boolean;
  /** 分片之间的让出方式：默认 setTimeout(0)，单元测试可注入即时实现 */
  yieldToUI?: () => Promise<void>;
};

/** 进度区间：某个规则阶段占全局进度的 from → to */
export type PolishStage = {
  from: number;
  to: number;
};

/** 已解析的运行上下文：分片调度器与规则共用 */
export type PolishRunContext = {
  /** 让出主线程一次，给触摸与渲染插队的机会 */
  yieldToUI: () => Promise<void>;
  /** 上报全局进度，越界值会被夹到 0-1 */
  reportProgress: (value: number) => void;
  /** 已取消则抛出 PolishCancelledError */
  ensureActive: () => void;
};

/**
 * 行处理器：逐行喂入，finish 取产物。
 *
 * 每条规则的同步入口与异步分片调度共用同一套逐行实现，
 * 保证分片执行与整篇同步执行的结果完全一致。
 */
export type LineProcessor<T> = {
  push(line: string): void;
  finish(): T;
};

/** 精校统计：用于结果提示与测试断言 */
export type PolishStats = {
  /** 精校后正文字符数（不含换行符） */
  totalChars: number;
  /** 精校后章节数：与解析器同口径（buildChapterIndex） */
  chapterCount: number;
  /** 自动插入的章节标题数量 */
  insertedChapters: number;
  /** 被拆成独立行的标题数量（标题粘连正文、行内标题） */
  repairedHeadings: number;
  /** 一句话内汉字之间被去掉的换行符数量 */
  joinedLines: number;
  /** 超长行拆分产生的额外段落数量 */
  splitParagraphs: number;
  /** 全角 / 半角统一替换的字符数量 */
  normalizedWidths: number;
};

/** 精校可选项：默认全部开启，便于后续按需关闭个别规则 */
export type PolishOptions = {
  /** 中文语境下把 ... / 。。。 统一为 ……，默认开启 */
  normalizeEllipsis?: boolean;
  /** 去掉一句话内汉字之间的换行符，默认开启 */
  mergeSentenceLines?: boolean;
};

/** 纯函数精校产物 */
export type PolishTextResult = {
  text: string;
  stats: PolishStats;
};

/** 全半角统一结果：文本与替换次数 */
export type WidthNormalizeResult = {
  text: string;
  changes: number;
};

/** 标题修复结果：文本与修复数量 */
export type HeadingRepairResult = {
  text: string;
  repairedHeadings: number;
};

/** 句中换行合并结果：文本与去掉的换行数量 */
export type LineJoinResult = {
  text: string;
  joinedLines: number;
};

/** 段落修复结果：文本与拆分出的额外段落数量 */
export type ParagraphRepairResult = {
  text: string;
  splitParagraphs: number;
};

/** 自动分章结果：文本与插入标题数量 */
export type ChapterGenerateResult = {
  text: string;
  insertedChapters: number;
};

/** 全半角统一的逐行产物 */
export type WidthNormalizeLinesResult = {
  lines: string[];
  changes: number;
};

/** 标题修复的逐行产物 */
export type HeadingRepairLinesResult = {
  lines: string[];
  repairedHeadings: number;
};

/** 句中换行合并的逐行产物 */
export type LineJoinLinesResult = {
  lines: string[];
  joinedLines: number;
};

/** 段落修复的逐行产物 */
export type ParagraphRepairLinesResult = {
  lines: string[];
  splitParagraphs: number;
};

/** 自动分章的逐行产物 */
export type ChapterGenerateLinesResult = {
  lines: string[];
  insertedChapters: number;
};

/** IO 编排产物：书架新条目与统计 */
export type PolishResult = {
  book: ShelfBook;
  stats: PolishStats;
};
