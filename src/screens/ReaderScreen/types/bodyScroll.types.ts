/**
 * 正文列表程序化滚动业务类型
 *
 * - 只服务阅读页的正文滚动 Hook：列表引用、程序化定位与失败重试。
 * - 与 bodyList.types.ts 分工：那边是 FlatList 回调参数，这里是 Hook 的输入输出契约。
 */

import type { RefObject } from 'react';
import type { FlatListInstance } from 'react-native';

import type { ScrollToIndexFailedInfo } from './bodyList.types';

/** 正文滚动控制集合 */
export type BodyScroll = {
  /** 正文列表引用：直接传给 FlatList 的 ref */
  bodyRef: RefObject<FlatListInstance | null>;
  /** 滚动到正文顶部 */
  scrollToTop: (animated: boolean) => void;
  /** 滚动到指定段落下标；正文列表未挂载时返回 false */
  scrollToParagraph: (paragraphIndex: number, animated: boolean) => boolean;
  /** 目标段落尚未渲染时的滚动失败兜底 */
  handleScrollToIndexFailed: (info: ScrollToIndexFailedInfo) => void;
  /** 清掉待执行 / 待重试的滚动：定位结束或用户接管时调用 */
  clearPendingScroll: () => void;
};
