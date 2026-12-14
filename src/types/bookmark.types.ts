/**
 * 书签类型
 *
 * - 数据库仓库、阅读页书签 Hook、抽屉与操作栏共同引用。
 * - 定位键与阅读进度一致：书键 + 章起点 + 句序号。
 * - 章节标题与句摘要是收藏时的快照，列表展示无需再读正文。
 */

/** 一条书签 */
export type BookmarkRecord = {
  /** 章起点，全书唯一 */
  chapterStart: number;
  /** 章内句子序号 */
  sentenceIndex: number;
  /** 收藏时的章节标题快照 */
  chapterTitle: string;
  /** 收藏时的句摘要快照，最多 60 字 */
  excerpt: string;
  /** 收藏时间，毫秒 */
  createdAt: number;
};

/** 新增书签的入参；创建时间由仓储写入 */
export type BookmarkInput = Omit<BookmarkRecord, 'createdAt'>;
