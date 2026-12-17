/**
 * 阅读页顶栏 / 分章栏自动显隐 Hook
 *
 * - 向下滚动隐藏，向上滚动或滚动条触底显示。
 * - 触底同时参考原生内容高度与估算内容高度，取较小值作为可滚动上限，
 *   避免虚拟化 contentSize 偏小导致提前触底，也避免估算偏高导致永远不触底。
 * - 方向变化按阈值过滤点按回弹等微小抖动；首次滚动只建立基准，不切换显隐。
 * - 这里不区分用户 / 程序化滚动，由阅读页入口决定是否转发滚动事件。
 */

import { useCallback, useRef, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

import type { ReaderChromeState } from '../types/chrome.types';

/** 判定方向变化的最小位移（px） */
const SCROLL_DIRECTION_THRESHOLD = 2;
/** 触底判定容差（px） */
const BOTTOM_TOLERANCE = 8;

/**
 * 顶栏 / 分章栏自动显隐 Hook
 *
 * @param contentHeight 估算的正文内容总高度：用于判断滚动条是否触底
 */
export function useReaderChrome(contentHeight: number): ReaderChromeState {
  /** 顶栏 / 分章栏是否显示：初始显示 */
  const [visible, setVisible] = useState(true);
  /** 方向基准偏移；null 表示需要重新建立方向基准 */
  const anchorOffsetRef = useRef<number | null>(null);
  /** 最新估算内容高度：用 ref 读取，避免内容高度变化导致滚动回调重新绑定 */
  const contentHeightRef = useRef(contentHeight);
  contentHeightRef.current = contentHeight;

  /** 只在显隐真正变化时更新状态，避免滚动中无意义重渲 */
  const updateVisible = useCallback((next: boolean) => {
    setVisible(prev => (prev === next ? prev : next));
  }, []);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } =
        event.nativeEvent;
      const offset = contentOffset.y;
      const viewportHeight = layoutMeasurement.height;

      // 原生内容高度（含虚拟化占位）与估算高度的较小值作为底部上限
      const nativeMax = contentSize.height - viewportHeight;
      const estimatedMax = contentHeightRef.current - viewportHeight;
      const maxScroll = Math.max(0, Math.min(nativeMax, estimatedMax));
      const atBottom = offset >= maxScroll - BOTTOM_TOLERANCE;

      const anchorOffset = anchorOffsetRef.current;
      anchorOffsetRef.current = offset;

      // 触底或内容不足一屏时保持显示
      if (atBottom) {
        updateVisible(true);
        return;
      }
      // 首次滚动只建立方向基准
      if (anchorOffset === null) {
        return;
      }
      const delta = offset - anchorOffset;
      if (Math.abs(delta) < SCROLL_DIRECTION_THRESHOLD) {
        return;
      }
      // 向下滚动（偏移增大）隐藏，向上滚动（偏移减小）显示
      updateVisible(delta < 0);
    },
    [updateVisible],
  );

  const reset = useCallback(() => {
    anchorOffsetRef.current = null;
    updateVisible(true);
  }, [updateVisible]);

  return { visible, onScroll, reset };
}
