/**
 * 书架 · 本机精校 Hook
 *
 * - 独立于 useShelfBooks，只在书架页内编排精校流程与结果提示。
 * - 精校服务只读源书并另存新书；成功后启动新书后台解析并刷新书架。
 * - 进度按整数百分比节流回传，避免分片回调触发高频重渲。
 * - 取消只打标记，精校在下一个分片边界停下；用户取消不弹失败提示。
 * - 执行期间记录 polishingId 并配合 ref 防重复触发；失败统一用 Alert 提示。
 */

import { useRef, useState } from 'react';
import { Alert } from 'react-native';

import { startBookParse } from '../../../services/common/bookParseStore';
import { PolishCancelledError, polishBookCopy } from '../../../services/shelf';
import type { ShelfBook } from '../../../types/book.types';
import type { ShelfPolishState } from '../types/shelfBooks.types';

/** 本机精校 Hook：接收刷新书架的回调，返回精校中状态、进度与执行 / 取消函数 */
export function useBookPolish(
  refreshBooks: () => Promise<void>,
): ShelfPolishState {
  // 正在精校的书 id：用于行内提示与互斥
  const [polishingId, setPolishingId] = useState<string | null>(null);
  // 精校进度 0-1：只在整数百分比变化时更新
  const [polishProgress, setPolishProgress] = useState(0);
  // ref 防连点竞态：状态更新前的重复点击也直接忽略
  const runningRef = useRef(false);
  // 取消标记：精校在分片边界读取它
  const cancelledRef = useRef(false);
  // 上次上报的整数百分比：用于节流进度重渲
  const percentRef = useRef(-1);

  /** 进度回调：整数百分比没变就忽略 */
  const handleProgress = (value: number) => {
    const percent = Math.round(value * 100);
    if (percent === percentRef.current) {
      return;
    }
    percentRef.current = percent;
    setPolishProgress(value);
  };

  const polishBook = async (book: ShelfBook) => {
    if (runningRef.current) {
      return;
    }
    runningRef.current = true;
    cancelledRef.current = false;
    percentRef.current = -1;
    setPolishingId(book.id);
    setPolishProgress(0);
    try {
      const { book: created, stats } = await polishBookCopy(book, {
        onProgress: handleProgress,
        isCancelled: () => cancelledRef.current,
      });
      // 与导入保持一致：先启动新书解析，再重新扫描列表
      startBookParse(created);
      await refreshBooks();
      Alert.alert(
        '精校完成',
        `已生成《${created.name}》，共 ${stats.chapterCount} 章`,
      );
    } catch (error) {
      // 用户主动取消：不提示失败，也不启动解析
      if (!(error instanceof PolishCancelledError)) {
        Alert.alert(
          '精校失败',
          error instanceof Error ? error.message : '请稍后重试',
        );
      }
    } finally {
      runningRef.current = false;
      cancelledRef.current = false;
      setPolishingId(null);
      setPolishProgress(0);
    }
  };

  /** 取消精校：只设置标记，真正中止发生在下一个分片边界 */
  const cancelPolish = () => {
    if (runningRef.current) {
      cancelledRef.current = true;
    }
  };

  return { polishingId, polishProgress, polishBook, cancelPolish };
}
