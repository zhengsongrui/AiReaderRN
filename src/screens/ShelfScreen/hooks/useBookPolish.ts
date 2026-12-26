/**
 * 书架 · 自动精校 Hook
 *
 * - 独立于 useShelfBooks，只在书架页内编排精校流程与结果提示。
 * - 精校服务只读源书并另存新书；成功后启动新书后台解析并刷新书架。
 * - 执行期间记录 polishingId 并配合 ref 防重复触发；失败统一用 Alert 提示。
 */

import { useRef, useState } from 'react';
import { Alert } from 'react-native';

import { startBookParse } from '../../../services/common/bookParseStore';
import { polishBookCopy } from '../../../services/shelf';
import type { ShelfBook } from '../../../types/book.types';
import type { ShelfPolishState } from '../types/shelfBooks.types';

/** 自动精校 Hook：接收刷新书架的回调，返回精校中状态与执行函数 */
export function useBookPolish(
  refreshBooks: () => Promise<void>,
): ShelfPolishState {
  // 正在精校的书 id：用于行内提示与互斥
  const [polishingId, setPolishingId] = useState<string | null>(null);
  // ref 防连点竞态：状态更新前的重复点击也直接忽略
  const runningRef = useRef(false);

  const polishBook = async (book: ShelfBook) => {
    if (runningRef.current) {
      return;
    }
    runningRef.current = true;
    setPolishingId(book.id);
    try {
      const { book: created, stats } = await polishBookCopy(book);
      // 与导入保持一致：先启动新书解析，再重新扫描列表
      startBookParse(created);
      await refreshBooks();
      Alert.alert(
        '精校完成',
        `已生成《${created.name}》，共 ${stats.chapterCount} 章`,
      );
    } catch (error) {
      Alert.alert(
        '精校失败',
        error instanceof Error ? error.message : '请稍后重试',
      );
    } finally {
      runningRef.current = false;
      setPolishingId(null);
    }
  };

  return { polishingId, polishBook };
}
