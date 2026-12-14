/**
 * 单书阅读进度 Hook
 *
 * - 挂载时读取一次进度，供阅读页决定从章首还是上次位置开始。
 * - 保存走内存 + 去抖：滚动过程只更新内存，停止后合并写一次数据库。
 * - 卸载、换书、切到后台时立即落盘，避免最后一次位置丢失。
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  loadReadingProgress,
  saveReadingProgress,
} from '../../../db/readingProgressRepo';
import type { ReadingAnchor } from '../../../types/reader.types';
import type { ReadingProgressResult } from '../types/readingProgress.types';

/** 去抖间隔：合并滚动过程中的连续位置变化 */
const SAVE_DELAY = 500;

/** 阅读进度 Hook：按书键读写唯一一条“章 + 句”锚点 */
export function useReadingProgress(bookKey: string): ReadingProgressResult {
  const [progress, setProgress] = useState<
    ReadingAnchor | null | undefined
  >(undefined);
  /** 等待写入的最新锚点 */
  const pendingRef = useRef<ReadingAnchor | null>(null);
  /** 最近一次安排写入的锚点，用于跳过重复上报 */
  const savedRef = useRef<ReadingAnchor | null>(null);
  /** 去抖定时器 */
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** 清掉尚未触发的去抖定时器 */
  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  /** 立即把待写入锚点落盘；没有待写入值时只清定时器 */
  const flush = useCallback(() => {
    clearTimer();
    const anchor = pendingRef.current;
    if (!anchor) {
      return;
    }
    pendingRef.current = null;
    savedRef.current = anchor;
    saveReadingProgress(bookKey, anchor).catch(() => {});
  }, [bookKey, clearTimer]);

  // 换书时先清空旧状态，再读取新书进度，避免短暂显示上一本书的位置
  useEffect(() => {
    let active = true;
    pendingRef.current = null;
    savedRef.current = null;
    clearTimer();
    setProgress(undefined);

    loadReadingProgress(bookKey)
      .then(anchor => {
        if (active) {
          setProgress(anchor);
        }
      })
      .catch(() => {
        // 读取失败按无进度处理，不影响正常从章首阅读
        if (active) {
          setProgress(null);
        }
      });

    return () => {
      active = false;
    };
  }, [bookKey, clearTimer]);

  // 卸载或换书前强制执行一次落盘
  useEffect(() => flush, [flush]);

  // 切到后台时立即落盘，降低进程被系统回收造成的丢失
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') {
        flush();
      }
    });
    return () => subscription.remove();
  }, [flush]);

  const saveAnchor = useCallback(
    (anchor: ReadingAnchor) => {
      // 同一锚点重复上报不重复写入
      const saved = savedRef.current;
      if (
        saved &&
        saved.chapterStart === anchor.chapterStart &&
        saved.chapterIndex === anchor.chapterIndex &&
        saved.sentenceIndex === anchor.sentenceIndex
      ) {
        // 最新位置已经落盘：取消仍在等待的旧锚点，避免旧值覆盖新位置
        pendingRef.current = null;
        clearTimer();
        return;
      }

      pendingRef.current = anchor;
      clearTimer();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        const pending = pendingRef.current;
        if (!pending) {
          return;
        }
        pendingRef.current = null;
        savedRef.current = pending;
        saveReadingProgress(bookKey, pending).catch(() => {});
      }, SAVE_DELAY);
    },
    [bookKey, clearTimer],
  );

  return { progress, saveAnchor };
}
