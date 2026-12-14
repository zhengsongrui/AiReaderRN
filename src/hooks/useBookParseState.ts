/**
 * 订阅单本书解析状态的 Hook
 *
 * 用 useSyncExternalStore 把模块级解析状态接入 React，
 * 书架行只需按 bookId 订阅，不关心解析任务本身。
 */

import { useCallback, useSyncExternalStore } from 'react';

import {
  getBookParseState,
  subscribeBookParse,
} from '../services/common/bookParseStore';
import type { BookParseState } from '../types/parse.types';

/** 返回某本书当前的解析状态与进度 */
export function useBookParseState(bookId: string): BookParseState {
  const subscribe = useCallback(
    (listener: () => void) => subscribeBookParse(bookId, listener),
    [bookId],
  );
  const getSnapshot = useCallback(() => getBookParseState(bookId), [bookId]);

  return useSyncExternalStore(subscribe, getSnapshot);
}
