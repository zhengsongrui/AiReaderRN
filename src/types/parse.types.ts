/**
 * 解析结果类型
 *
 * - 解析服务、解析状态仓库、数据库与阅读页共同引用。
 * - 章节偏移基于规范化后的 UTF-16 字符串下标；
 *   字节区间只用于从派生 UTF-8 正文里直接定位本章，避免整本解码。
 * - 仅声明数据结构，不含运行时代码，放在最外层公共 types。
 */

/** 一章的边界与标题；偏移基于规范化后的 UTF-16 字符串下标 */
export type ParsedChapter = {
  /** 章节标题；识别不到时使用书名或“开篇” */
  title: string;
  /** 标题行起始偏移，用于目录定位 */
  start: number;
  /** 正文起始偏移，标题行换行之后 */
  contentStart: number;
  /** 本章结束偏移，不含下一章标题 */
  end: number;
};

/**
 * 章节索引 + 派生正文中的字节区间。
 *
 * - 字符偏移仍是句切分、书签、进度的锚点；
 * - 字节区间只用于从派生 UTF-8 正文里直接定位本章，避免整本解码。
 */
export type ParsedChapterSpan = ParsedChapter & {
  /** 本章起点（标题行）在派生正文中的字节位置 */
  cacheStart: number;
  /** 本章终点（不含下一章标题）在派生正文中的字节位置 */
  cacheEnd: number;
};

/** 解析状态：idle 未开始、parsing 解析中、ready 完成、error 失败 */
export type BookParseStatus = 'idle' | 'parsing' | 'ready' | 'error';

/**
 * 书架行与阅读页订阅的解析状态。
 *
 * 目录是否还在建立直接看 status === 'parsing'，不再单独维护派生标志位。
 */
export type BookParseState = {
  /** 当前状态 */
  status: BookParseStatus;
  /** 0 到 1 的解析进度，仅 parsing 时有意义 */
  progress: number;
  /** 已封章的章节（含字节区间）；解析中会持续增长，正在解码的末章不在此列 */
  chapters: ParsedChapterSpan[];
};
