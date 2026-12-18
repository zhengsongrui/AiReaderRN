/**
 * 目录与章节导航业务类型
 *
 * - 阅读页顶栏、翻章栏、空态与目录抽屉的属性。
 * - 这些组件共同服务于“目录建立 / 章节切换 / 空态提示”这一业务。
 */

import type { BookmarkRecord } from '../../../types/bookmark.types';
import type {
  BookParseStatus,
  ParsedChapterSpan,
} from '../../../types/parse.types';

/** 顶栏属性 */
export type ReaderHeaderProps = {
  /** 书名 */
  title: string;
  /** 点击返回 */
  onBack: () => void;
  /** 点击设置：跳转系统设置页 */
  onSettings: () => void;
  /** 目录是否仍在建立 */
  building: boolean;
  /** 建立进度（0-100），仅 building 时有意义 */
  percent: number;
  /** 顶部安全区高度 */
  topInset: number;
};

/** 翻章栏属性 */
export type ReaderFooterProps = {
  /** 章节计数文本，如 "3/120"；空串表示不显示 */
  counter: string;
  /** 是否存在上一章 */
  hasPrev: boolean;
  /** 是否存在下一章 */
  hasNext: boolean;
  /** 点击上一章 */
  onPrev: () => void;
  /** 点击下一章 */
  onNext: () => void;
  /** 底部安全区高度 */
  bottomInset: number;
};

/** 空态属性 */
export type ReaderHintProps = {
  /** 当前解析状态 */
  status: BookParseStatus;
  /** 建立进度（0-100），仅解析中时有意义 */
  percent: number;
  /** 点击重试解析 */
  onRetry: () => void;
};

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
