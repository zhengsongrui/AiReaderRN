/**
 * 章节正文业务类型
 *
 * - 只服务阅读页的当前章正文加载 Hook。
 */

/** 章节正文加载结果 */
export type ChapterContentResult = {
  /** 已就绪的正文；未就绪或失败时为空串 */
  text: string;
  /** 是否正在加载（存在章节但快照未就绪） */
  loading: boolean;
  /** 本章是否读取失败 */
  failed: boolean;
};

/** 当前章正文快照：章起点与正文 / 失败标记绑定 */
export type ChapterContentSnapshot = {
  /** 快照所属章的起点（全书唯一） */
  chapterStart: number;
  /** 正文；null 表示读取失败 */
  text: string | null;
  /** 本章是否读取失败 */
  failed: boolean;
};
