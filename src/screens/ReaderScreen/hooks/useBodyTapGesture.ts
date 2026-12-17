/**
 * 正文点按手势判定
 *
 * - 把“点按切换操作栏 / 拖动或惯性滚动不判定”的逻辑从阅读页中抽出。
 * - 只做轻量记录，不拦截 FlatList 自身的手势处理。
 * - 换章时调用 resetGesture，避免旧手势标记残留、把新章的点击误判为滚动。
 */

import { useCallback, useRef } from 'react';
import type { GestureResponderEvent } from 'react-native';

import type {
  BodyTapGesture,
  TouchPoint,
} from '../types/bodyTapGesture.types';

/** 点击判定阈值：按下到抬起的位移超过该值视为滚动 */
const TAP_MOVE_LIMIT = 10;

/**
 * 正文点按手势 Hook。
 *
 * @param onTap 有效点按（位移在阈值内且未滚动）时执行的回调
 */
export function useBodyTapGesture(onTap: () => void): BodyTapGesture {
  /** 本次触摸起点；null 表示没有正在跟踪的触摸 */
  const touchStart = useRef<TouchPoint | null>(null);
  /** 本次触摸是否已转为滚动 */
  const dragged = useRef(false);
  /** 是否处于惯性滚动中，避免点停滚动时误触发 onTap */
  const momentum = useRef(false);
  /** 最新 onTap：调用方每次渲染可能传入新函数，用 ref 保持手势回调引用稳定 */
  const onTapRef = useRef(onTap);
  onTapRef.current = onTap;

  const onTouchStart = useCallback((event: GestureResponderEvent) => {
    touchStart.current = {
      x: event.nativeEvent.pageX,
      y: event.nativeEvent.pageY,
    };
    dragged.current = false;
  }, []);

  const onTouchEnd = useCallback((event: GestureResponderEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    // 没有起点、已拖动或仍在惯性滚动中：不判定为点按
    if (!start || dragged.current || momentum.current) {
      return;
    }
    const moved =
      Math.abs(event.nativeEvent.pageX - start.x) +
      Math.abs(event.nativeEvent.pageY - start.y);
    if (moved > TAP_MOVE_LIMIT) {
      return;
    }
    onTapRef.current();
  }, []);

  const onTouchCancel = useCallback(() => {
    touchStart.current = null;
    dragged.current = false;
  }, []);

  const onScrollBeginDrag = useCallback(() => {
    dragged.current = true;
  }, []);

  const onMomentumScrollBegin = useCallback(() => {
    momentum.current = true;
  }, []);

  const onMomentumScrollEnd = useCallback(() => {
    momentum.current = false;
  }, []);

  /** 清空本次手势标记：换章等列表重建场景调用 */
  const resetGesture = useCallback(() => {
    touchStart.current = null;
    dragged.current = false;
    momentum.current = false;
  }, []);

  return {
    onTouchStart,
    onTouchEnd,
    onTouchCancel,
    onScrollBeginDrag,
    onMomentumScrollBegin,
    onMomentumScrollEnd,
    resetGesture,
  };
}
