/**
 * 书架领域共享类型
 *
 * - 仅声明数据结构，不包含运行时代码与样式，避免组件之间交叉依赖。
 * - 由书架页（列表容器）与条目行组件共同引用，保证字段语义一致。
 */

/** 一条书架条目渲染所需的最小字段（V03-1 由私有目录扫描生成） */
export type ShelfBook = {
  /** 条目唯一标识：私有文件绝对路径，虚拟列表 key 用 */
  id: string;
  /** 书名 */
  name: string;
  /** 大小（展示用文本，如 "2.3 MB"） */
  sizeText: string;
};

/** 本次支持的文本编码 */
export type BookEncoding = 'utf8' | 'gb18030' | 'utf16le' | 'utf16be';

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
