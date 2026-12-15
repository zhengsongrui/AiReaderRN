/**
 * 阅读进度恢复与锚点定位业务类型
 *
 * - 只服务阅读页的 useReadingRestore Hook：进入页面恢复上次进度、书签跳转定位。
 */

import type { RefObject } from 'react';

import type {
  BookParseStatus,
  ParsedChapterSpan,
} from '../../../types/parse.types';
import type { ParagraphLayout, ReadingAnchor } from '../../../types/reader.types';

/** 进度恢复与锚点定位 Hook 入参 */
export type ReadingRestoreInput = {
  /** 阅读进度：undefined 读取中，null 无进度，否则为上次锚点 */
  readingProgress: ReadingAnchor | null | undefined;
  /** 已封章目录；解析中会持续增长 */
  chapters: ParsedChapterSpan[];
  /** 解析状态：解析中目标章可能尚未封章，需要等待 */
  status: BookParseStatus;
  /** 当前显示章下标 */
  chapterIndex: number;
  /** 当前章段落排版 */
  paragraphs: ParagraphLayout[];
  /** 当前章正文是否加载中 */
  loading: boolean;
  /** 当前章正文是否读取失败 */
  failed: boolean;
  /** 用户是否已拖动正文：进度读取慢于用户操作时不再回跳 */
  userScrolledRef: RefObject<boolean>;
  /** 切换当前显示章下标 */
  setChapterIndex: (index: number) => void;
  /** 同时更新可视句 ref 与展示状态 */
  updateVisibleSentence: (value: number) => void;
  /** 清掉书签跳转的临时高亮句 */
  clearHighlight: () => void;
  /** 滚动到目标段落；正文列表未挂载时返回 false */
  scrollToParagraph: (paragraphIndex: number, animated: boolean) => boolean;
  /** 滚动到章首 */
  scrollToTop: (animated: boolean) => void;
  /** 清掉滚动失败重试的待办 */
  clearPendingScroll: () => void;
};

/** 进度恢复与锚点定位结果 */
export type ReadingRestore = {
  /** 是否正在进度恢复 / 书签定位：期间不写阅读进度、不新增书签 */
  restoringRef: RefObject<boolean>;
  /** 取消当前恢复流程：用户主动跳章或听书自动切章时调用 */
  cancelRestore: () => void;
  /** 跳到指定锚点：书签跳转复用进度恢复的定位与滚动兜底 */
  jumpToAnchor: (anchor: ReadingAnchor) => void;
};
