/**
 * 章节跳转与书签操作业务类型
 *
 * - 只服务阅读页的 useReaderNavigation Hook。
 * - 覆盖目录 / 上一章 / 下一章跳转、书签跳转与收藏，以及抽屉、高亮两项交互状态。
 */

import type { RefObject } from 'react';

import type {
  BookmarkInput,
  BookmarkRecord,
} from '../../../types/bookmark.types';
import type { ParsedChapterSpan } from '../../../types/parse.types';
import type { ParagraphLayout, ReadingAnchor } from '../../../types/reader.types';

/** 章节跳转与书签操作 Hook 入参 */
export type ReaderNavigationInput = {
  /** 已封章目录；解析中会持续增长 */
  chapters: ParsedChapterSpan[];
  /** 当前显示章下标 */
  chapterIndex: number;
  /** 当前章段落排版 */
  paragraphs: ParagraphLayout[];
  /** 本书书签，按章节与句序排列 */
  bookmarks: BookmarkRecord[];
  /** 书签是否已完成首次读取 */
  bookmarksReady: boolean;
  /** 新增书签；重复收藏不报错 */
  addBookmark: (input: BookmarkInput) => Promise<void>;
  /** 按章起点与句序号删除书签 */
  removeBookmark: (chapterStart: number, sentenceIndex: number) => Promise<void>;
  /** 当前可视句序号：新增书签时读取 */
  visibleSentenceRef: RefObject<number>;
  /** 当前书签跳转高亮句；null 表示没有。由页面持有并与进度恢复共用 */
  highlightSentence: number | null;
  /** 更新书签跳转高亮句 */
  setHighlightSentence: (value: number | null) => void;
  /** 是否正在进度恢复 / 定位：期间不新增书签 */
  restoringRef: RefObject<boolean>;
  /** 用户是否已拖动正文 */
  userScrolledRef: RefObject<boolean>;
  /** 切换当前显示章下标 */
  setChapterIndex: (index: number) => void;
  /** 取消当前进度恢复流程 */
  cancelRestore: () => void;
  /** 跳到指定锚点：书签跳转复用进度恢复的定位与滚动兜底 */
  jumpToAnchor: (anchor: ReadingAnchor) => void;
  /** 记录最新阅读锚点 */
  saveAnchor: (anchor: ReadingAnchor) => void;
  /** 滚动到章首 */
  scrollToTop: (animated: boolean) => void;
  /** 同时更新可视句 ref 与展示状态 */
  updateVisibleSentence: (value: number) => void;
  /** 清空正文手势标记 */
  resetGesture: () => void;
  /** 顶栏与翻章栏恢复显示 */
  resetChrome: () => void;
};

/** 章节跳转与书签操作结果 */
export type ReaderNavigation = {
  /** 左侧抽屉是否显示 */
  drawerVisible: boolean;
  /** 打开左侧抽屉 */
  openDrawer: () => void;
  /** 关闭左侧抽屉 */
  closeDrawer: () => void;
  /** 当前章已收藏句集合：正文标识与操作栏文案共用 */
  bookmarkedSentenceIndices: ReadonlySet<number>;
  /** 统一章节跳转入口；closeDrawer 为 true 时同时关闭抽屉 */
  jumpToChapter: (target: number, closeDrawer?: boolean) => void;
  /** 听书自动切章：清理旧定位 / 高亮后切到播放章 */
  switchChapterForListen: (targetIndex: number, sentenceIndex: number) => void;
  /** 跳转到书签句；跳转成功才关闭抽屉 */
  jumpToBookmark: (bookmark: BookmarkRecord) => void;
  /** 收藏 / 取消收藏当前可视句 */
  toggleBookmark: () => void;
  /** 删除指定书签；若为当前高亮目标同时清掉高亮 */
  deleteBookmark: (bookmark: BookmarkRecord) => void;
};
