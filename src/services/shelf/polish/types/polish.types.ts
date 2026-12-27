/**
 * 自动精校类型
 *
 * - 纯函数产物与 IO 编排结果。
 * - 只服务精校分支模块，放在本模块的 types 目录。
 */

import type { ShelfBook } from '../../../../types/book.types';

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

/** IO 编排产物：书架新条目与统计 */
export type PolishResult = {
  book: ShelfBook;
  stats: PolishStats;
};
