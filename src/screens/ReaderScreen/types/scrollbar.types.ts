/**
 * 阅读页常显滚动条业务类型
 *
 * - 只服务阅读页正文与目录列表的滚动条覆盖层及其 Hook。
 * - 抽成独立类型，避免组件与 Hook 重复声明属性结构。
 */

import type {
  Animated,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from 'react-native';

/** 常显滚动条组件属性 */
export type ReaderScrollbarProps = {
  /** 列表当前滚动偏移，由 Hook 中的 Animated 值实时更新 */
  scrollY: Animated.Value;
  /** 列表内容总高度 */
  contentHeight: number;
  /** 列表可视区高度（也作为滚动条轨道全高） */
  viewportHeight: number;
};

/** 常显滚动条 Hook 返回值：列表回调 + 渲染所需数据 */
export type ReaderScrollbarState = {
  /** 列表当前滚动偏移（更新不触发组件重渲） */
  scrollY: Animated.Value;
  /** 列表内容总高度 */
  contentHeight: number;
  /** 列表可视区高度 */
  viewportHeight: number;
  /** 列表 onLayout：记录可视区高度 */
  onLayout: (event: LayoutChangeEvent) => void;
  /** 列表 onContentSizeChange：记录内容总高度 */
  onContentSizeChange: (width: number, height: number) => void;
  /** 列表 onScroll：同步滚动偏移到滚动条 */
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** 复位滚动偏移：换章等列表回到顶部时调用 */
  reset: () => void;
};
