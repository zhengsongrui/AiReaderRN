/**
 * 正文列表业务类型
 *
 * - 只服务阅读页正文 FlatList 的可视区回调与滚动兜底。
 * - 抽成独立类型，避免页面入口重复声明匿名对象类型。
 */

import type { ListViewToken } from 'react-native';

/** 可视区变化回调参数：只取本次可见的列表项 */
export type ViewableItemsChangeInfo = {
  /** 本次可视区内渲染的列表项 */
  viewableItems: ListViewToken[];
};

/** 滚动到指定段落失败时的回调参数 */
export type ScrollToIndexFailedInfo = {
  /** 目标段落下标 */
  index: number;
  /** 已渲染项的平均高度，用于估算偏移 */
  averageItemLength: number;
};
