/**
 * 书签业务类型
 *
 * - 只服务阅读页的单书书签 Hook。
 */

import type {
  BookmarkInput,
  BookmarkRecord,
} from '../../../types/bookmark.types';

/** 书签 Hook 返回值 */
export type BookmarksResult = {
  /** 本书书签，按章节与句序排列 */
  bookmarks: BookmarkRecord[];
  /** 是否已完成首次读取 */
  ready: boolean;
  /** 新增书签；重复收藏不报错 */
  addBookmark: (input: BookmarkInput) => Promise<void>;
  /** 删除指定章、指定句的书签 */
  removeBookmark: (
    chapterStart: number,
    sentenceIndex: number,
  ) => Promise<void>;
};
