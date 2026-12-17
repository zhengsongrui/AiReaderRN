/**
 * 正文列表程序化滚动 Hook
 *
 * - 把正文 FlatList 的引用、程序化滚动与 scrollToIndex 失败兜底收在一处。
 * - 滚动请求以待办对象身份区分：失败回调只处理最近一次请求，目标已变化则自动放弃。
 * - 帧回调与 80ms 重试定时器在卸载时统一清理，避免离开页面后仍尝试滚动。
 * - 段落定位按顶部浮层偏移做 viewOffset 避让，避免目标段落被顶栏遮挡。
 */

import { useCallback, useEffect, useRef } from 'react';
import type { FlatListInstance } from 'react-native';

import type { ScrollToIndexFailedInfo } from '../types/bodyList.types';
import type { BodyScroll } from '../types/bodyScroll.types';

/** 目标段落未渲染时的最多重试次数 */
const MAX_SCROLL_RETRY = 2;
/** 按平均高度估算偏移后，隔多久再次尝试定位（毫秒） */
const RETRY_DELAY = 80;

/** 一次待执行的滚动请求：目标段落、是否动画与已重试次数 */
type PendingScroll = {
  index: number;
  animated: boolean;
  attempts: number;
};

/**
 * 正文滚动控制 Hook
 *
 * @param topOffset 顶部避让偏移（顶栏高度 + 正文顶部边距）
 */
export function useBodyScroll(topOffset: number): BodyScroll {
  /** 正文列表引用 */
  const bodyRef = useRef<FlatListInstance>(null);
  /** 最近一次滚动请求；null 表示没有待处理定位。对象身份即请求身份 */
  const pendingRef = useRef<PendingScroll | null>(null);
  /** 等待渲染帧的滚动请求 */
  const frameRef = useRef<number | null>(null);
  /** 滚动失败后的重试定时器 */
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /**
   * 顶部避让偏移：用 ref 保存最新值，保持滚动回调引用稳定，
   * 避免顶栏高度测量变化时重复触发恢复 / 听书跟随 effect。
   */
  const topOffsetRef = useRef(topOffset);
  topOffsetRef.current = topOffset;

  /** 取消尚未执行的帧回调 */
  const cancelFrame = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  }, []);

  /** 清掉尚未触发的重试定时器 */
  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  /** 清掉待执行的帧与重试：新定位 / 定位结束 / 卸载时调用 */
  const clearPendingScroll = useCallback(() => {
    pendingRef.current = null;
    cancelFrame();
    clearRetryTimer();
  }, [cancelFrame, clearRetryTimer]);

  // 卸载时清掉未执行的帧与重试定时器
  useEffect(() => clearPendingScroll, [clearPendingScroll]);

  /** 立即发起一次滚动；段落为 0 时显式回顶 */
  const performScroll = useCallback((index: number, animated: boolean) => {
    const list = bodyRef.current;
    if (!list) {
      return;
    }
    if (index <= 0) {
      list.scrollToOffset({ offset: 0, animated });
      return;
    }
    list.scrollToIndex({
      index,
      viewPosition: 0,
      // 向上少滚顶部浮层偏移，让目标段顶部落在顶栏下方而不是被遮挡
      viewOffset: topOffsetRef.current,
      animated,
    });
  }, []);

  const scrollToTop = useCallback(
    (animated: boolean) => {
      // 显式回顶视为新动作：清掉待执行的旧定位
      clearPendingScroll();
      bodyRef.current?.scrollToOffset({ offset: 0, animated });
    },
    [clearPendingScroll],
  );

  const scrollToParagraph = useCallback(
    (paragraphIndex: number, animated: boolean): boolean => {
      if (!bodyRef.current) {
        return false;
      }
      // 新请求覆盖旧请求：旧帧与旧重试全部作废
      clearPendingScroll();
      const pending: PendingScroll = {
        index: paragraphIndex,
        animated,
        attempts: 0,
      };
      pendingRef.current = pending;
      // 等当前帧渲染完成再滚，确保 FlatList 已拿到段落数据
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = null;
        // 帧回调前已有新请求或已清理：放弃这次旧滚动
        if (pendingRef.current !== pending) {
          return;
        }
        performScroll(paragraphIndex, animated);
      });
      return true;
    },
    [clearPendingScroll, performScroll],
  );

  const handleScrollToIndexFailed = useCallback(
    (info: ScrollToIndexFailedInfo) => {
      const pending = pendingRef.current;
      // 只处理最近一次请求对应的段落，且重试次数有上限
      if (
        !pending ||
        pending.index !== info.index ||
        pending.attempts >= MAX_SCROLL_RETRY
      ) {
        return;
      }
      pending.attempts += 1;
      // 目标段落尚未渲染：先按平均高度估算偏移，稍后重试定位
      bodyRef.current?.scrollToOffset({
        offset: info.averageItemLength * info.index,
        animated: false,
      });
      clearRetryTimer();
      retryTimerRef.current = setTimeout(() => {
        retryTimerRef.current = null;
        // 重试窗口内目标已变化或被清理：放弃旧目标
        if (pendingRef.current !== pending) {
          return;
        }
        performScroll(pending.index, pending.animated);
      }, RETRY_DELAY);
    },
    [clearRetryTimer, performScroll],
  );

  return {
    bodyRef,
    scrollToTop,
    scrollToParagraph,
    handleScrollToIndexFailed,
    clearPendingScroll,
  };
}
