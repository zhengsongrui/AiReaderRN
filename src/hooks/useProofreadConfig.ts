/**
 * AI 精校配置 Hook
 *
 * - 订阅 proofreadConfigStore 快照，并在首次挂载时触发读库。
 * - 设置页「精校设置」tab 与 AI 精校页共用（跨页面 Hook 放 src/hooks/）。
 */

import { useEffect, useSyncExternalStore } from 'react';

import {
  getProofreadConfigSnapshot,
  loadProofreadConfig,
  subscribeProofreadConfig,
} from '../services/proofread/proofreadConfigStore';
import type { ProofreadConfigState } from '../services/proofread/types/proofread.types';

/** 读取精校配置快照；首次挂载自动触发读库（失败静默，页面按未配置态展示） */
export function useProofreadConfig(): ProofreadConfigState {
  const state = useSyncExternalStore(
    subscribeProofreadConfig,
    getProofreadConfigSnapshot,
  );

  useEffect(() => {
    loadProofreadConfig().catch(() => {});
  }, []);

  return state;
}
