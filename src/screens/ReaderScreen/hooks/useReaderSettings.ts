/**
 * 阅读页外观设置 Hook
 *
 * - 挂载时读取一次全局设置；没有记录或读取失败时使用默认值，不影响进入阅读。
 * - 修改立即更新内存状态（实时预览），并通过去抖合并写库，连续点按只落盘一次。
 * - 卸载时强制落盘，保证最后一次调整不丢失。
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  loadReaderSettings,
  saveReaderSettings,
} from '../../../db/readerSettingsRepo';
import { DEFAULT_READER_SETTINGS } from '../../../services/reader/readerStyle';
import type { ReaderSettings } from '../../../types/reader.types';
import type { ReaderSettingsResult } from '../types/readerSettings.types';

/** 去抖间隔：合并连续加减操作 */
const SAVE_DELAY = 300;

/** 阅读外观设置 Hook：全局单份设置的内存状态 + 异步持久化 */
export function useReaderSettings(): ReaderSettingsResult {
  const [settings, setSettings] =
    useState<ReaderSettings>(DEFAULT_READER_SETTINGS);
  /** 最新设置：连续修改时作为下一次合并的基准 */
  const settingsRef = useRef<ReaderSettings>(DEFAULT_READER_SETTINGS);
  /** 用户是否已修改过设置：一旦修改，首次读库结果不得再覆盖 */
  const touchedRef = useRef(false);
  /** 待写入数据库的最新设置 */
  const pendingRef = useRef<ReaderSettings | null>(null);
  /** 去抖定时器 */
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** 清掉尚未触发的去抖定时器 */
  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  /** 立即把待写入设置落盘；没有待写入值时只清定时器 */
  const flush = useCallback(() => {
    clearTimer();
    const pending = pendingRef.current;
    if (!pending) {
      return;
    }
    pendingRef.current = null;
    // 写盘失败静默：保留内存中的设置，下次修改会再次尝试
    saveReaderSettings(pending).catch(() => {});
  }, [clearTimer]);

  // 首次挂载读取全局设置，没有记录时沿用默认值
  useEffect(() => {
    let active = true;
    loadReaderSettings()
      .then(stored => {
        // 读取期间用户已改动设置：以用户的新值为准，避免被旧数据覆盖
        if (!active || !stored || touchedRef.current) {
          return;
        }
        settingsRef.current = stored;
        setSettings(stored);
      })
      .catch(() => {
        // 读取失败保持默认设置，不阻塞阅读
      });
    return () => {
      active = false;
    };
  }, []);

  // 卸载时强制落盘
  useEffect(() => flush, [flush]);

  /** 合并修改：立即生效，停止操作 SAVE_DELAY 后写库 */
  const updateSettings = useCallback(
    (patch: Partial<ReaderSettings>) => {
      touchedRef.current = true;
      const next = { ...settingsRef.current, ...patch };
      settingsRef.current = next;
      pendingRef.current = next;
      setSettings(next);
      clearTimer();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        flush();
      }, SAVE_DELAY);
    },
    [clearTimer, flush],
  );

  return { settings, updateSettings };
}
