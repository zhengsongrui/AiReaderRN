/**
 * 阅读页抽屉与目录 / 书签类型
 *
 * - 抽屉整体属性，以及目录 tab、书签 tab 与 tab 按钮属性。
 */

import type { BookmarkRecord } from '../../../types/bookmark.types';
import type { ParsedChapterSpan } from '../../../types/parse.types';

/** 抽屉属性 */
export type ReaderDrawerProps = {
  /** 是否显示 */
  visible: boolean;
  /** 已封章的章节列表；解析中时可能继续增长 */
  chapters: ParsedChapterSpan[];
  /** 当前正在阅读的章下标，用于高亮与打开时定位 */
  currentIndex: number;
  /** 目录是否仍在建立 */
  building: boolean;
  /** 建立进度（0-100），仅 building 时有意义 */
  percent: number;
  /** 本书书签，按章节与句序排列 */
  bookmarks: BookmarkRecord[];
  /** 书签是否已完成首次读取 */
  bookmarksReady: boolean;
  /** 关闭抽屉 */
  onClose: () => void;
  /** 点击某一章：只抛下标，由阅读页统一跳章 */
  onSelectChapter: (index: number) => void;
  /** 点击书签：由阅读页统一跳转到目标句 */
  onSelectBookmark: (bookmark: BookmarkRecord) => void;
  /** 删除书签 */
  onRemoveBookmark: (bookmark: BookmarkRecord) => void;
};

/** 目录 tab 属性：只展示目录列表并向上抛章节选择 */
export type CatalogTabProps = {
  /** 已封章的章节列表；解析中时可能继续增长 */
  chapters: ParsedChapterSpan[];
  /** 当前正在阅读的章下标，用于高亮与打开时定位 */
  currentIndex: number;
  /** 目录是否仍在建立 */
  building: boolean;
  /** 建立进度（0-100），仅 building 时有意义 */
  percent: number;
  /** 底部安全区高度：列表底部留白避让手势条 */
  bottomInset: number;
  /** 点击某一章：只抛下标，由阅读页统一跳章 */
  onSelectChapter: (index: number) => void;
};

/** 书签 tab 属性：只展示书签列表并向上抛跳转 / 删除 */
export type BookmarksTabProps = {
  /** 本书书签，按章节与句序排列 */
  bookmarks: BookmarkRecord[];
  /** 书签是否已完成首次读取 */
  bookmarksReady: boolean;
  /** 底部安全区高度：列表底部留白避让手势条 */
  bottomInset: number;
  /** 点击书签：由阅读页统一跳转到目标句 */
  onSelectBookmark: (bookmark: BookmarkRecord) => void;
  /** 删除书签 */
  onRemoveBookmark: (bookmark: BookmarkRecord) => void;
};

/** 抽屉内的两个 tab */
export type DrawerTabKey = 'catalog' | 'bookmarks';

/** 抽屉 tab 按钮属性 */
export type DrawerTabButtonProps = {
  /** tab 文案 */
  label: string;
  /** 是否为当前激活 tab */
  active: boolean;
  /** 点击切换 tab */
  onPress: () => void;
};
