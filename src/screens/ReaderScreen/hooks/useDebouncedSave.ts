/**
 * 去抖保存 Hook：统一管理「待写入值 + 定时器 + 立即 flush」
 *
 * - 只负责定时器与最新待写入值，不关心保存内容。
 * - save 回调变化时（例如换书后的 bookKey）会使用最新回调；
 *   调用方需在上下文变化前通过 effect cleanup 触发旧 flush，确保旧值写回旧上下文。
 */

import { useCallback, useRef } from 'react';

/** 去抖保存返回值 */
export type DebouncedSave<T> = {
  /** 安排一次保存：只保留最后一次值，停止操作 delay 后写库 */
  schedule: (value: T) => void;
  /** 立即把待保存值交给 save 并清定时器；没有待保存值时只清定时器 */
  flush: () => void;
  /** 取消定时器与待保存值（不触发保存） */
  cancel: () => void;
};

/**
 * 去抖保存 Hook。
 *
 * @param delay 去抖间隔（毫秒）
 * @param save 实际保存函数；应捕获当前上下文（如 bookKey），变化时需配合 effect 触发旧 flush
 */
export function useDebouncedSave<T>(
  delay: number,
  save: (value: T) => void,
): DebouncedSave<T> {
  /** 待保存值：用对象包裹以区分「没有待保存值」与值为 null / undefined 的情况 */
  const pendingRef = useRef<{ value: T } | null>(null);
  /** 去抖定时器 */
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** 清掉尚未触发的定时器 */
  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  /** 立即保存待写入值；save 变化时使用最新回调 */
  const flush = useCallback(() => {
    clearTimer();
    const pending = pendingRef.current;
    if (!pending) {
      return;
    }
    pendingRef.current = null;
    save(pending.value);
  }, [clearTimer, save]);

  /** 取消定时器与待保存值（不写入） */
  const cancel = useCallback(() => {
    clearTimer();
    pendingRef.current = null;
  }, [clearTimer]);

  /** 安排一次去抖保存：保留最新值，延时到后统一 flush */
  const schedule = useCallback(
    (value: T) => {
      pendingRef.current = { value };
      clearTimer();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        flush();
      }, delay);
    },
    [clearTimer, delay, flush],
  );

  return { schedule, flush, cancel };
}
