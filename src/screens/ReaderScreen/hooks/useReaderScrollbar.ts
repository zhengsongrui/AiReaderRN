/**
 * 阅读页常显滚动条 Hook
 *
 * - 收集列表视口高度、内容高度与滚动偏移，供 ReaderScrollbar 计算滑块尺寸与位置。
 * - 滚动偏移使用 Animated.Value：滚动时只更新动画值，不触发页面重渲，避免正文列表反复刷新。
 * - 视口高度与内容高度只在布局 / 内容变化时更新，变更频率低，用 state 驱动滑块重新计算。
 */

import { useCallback, useRef, useState } from 'react';
import {
  Animated,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import type { ReaderScrollbarState } from '../types/scrollbar.types';

/**
 * 常显滚动条 Hook：绑定到列表的回调与渲染所需数据
 *
 * @param contentHeightOverride 外部给定的内容总高度：正文列表虚拟化时
 *   onContentSizeChange 无法反映整章高度，传入估算值保持滑块稳定；
 *   不传则使用列表实测高度（目录列表）。
 */
export function useReaderScrollbar(
  contentHeightOverride?: number,
): ReaderScrollbarState {
  /** 当前滚动偏移：由 onScroll 持续写入，组件通过 Animated 插值读取 */
  const scrollY = useRef(new Animated.Value(0)).current;
  /** 内容总高度：内容变更（换章 / 改字号）时由列表回调更新 */
  const [contentHeight, setContentHeight] = useState(0);
  /** 可视区高度：列表布局完成时更新 */
  const [viewportHeight, setViewportHeight] = useState(0);

  /** 列表布局变化：记录当前可视区高度 */
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    setViewportHeight(event.nativeEvent.layout.height);
  }, []);

  /** 列表内容尺寸变化：记录内容总高度 */
  const onContentSizeChange = useCallback((_width: number, height: number) => {
    setContentHeight(height);
  }, []);

  /** 列表滚动：把最新偏移写入 Animated 值 */
  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollY.setValue(event.nativeEvent.contentOffset.y);
    },
    [scrollY],
  );

  /** 复位到顶部：换章重建列表后清掉上一章残留的滚动位置 */
  const reset = useCallback(() => {
    scrollY.setValue(0);
  }, [scrollY]);

  return {
    scrollY,
    // 优先使用外部传入的稳定高度，否则用列表内容尺寸回调的测量值
    contentHeight: contentHeightOverride ?? contentHeight,
    viewportHeight,
    onLayout,
    onContentSizeChange,
    onScroll,
    reset,
  };
}
