/**
 * 正文点按手势业务类型
 *
 * - 只服务阅读页的正文点按手势 Hook。
 */

import type { GestureResponderEvent } from 'react-native';

/** 手势处理集合，可直接铺到 FlatList 的触摸 / 滚动回调上 */
export type BodyTapGesture = {
  /** 记录触摸起点；每次新触摸重置滚动标记 */
  onTouchStart: (event: GestureResponderEvent) => void;
  /** 触摸结束：位移在阈值内且未滚动时触发 onTap */
  onTouchEnd: (event: GestureResponderEvent) => void;
  /** 触摸取消：清掉起点，避免下次抬起误判 */
  onTouchCancel: () => void;
  /** 开始拖动：标记为滚动 */
  onScrollBeginDrag: () => void;
  /** 惯性滚动开始：标记为滚动中 */
  onMomentumScrollBegin: () => void;
  /** 惯性滚动结束：清除滚动中标记 */
  onMomentumScrollEnd: () => void;
  /** 清空全部手势标记：换章时调用 */
  resetGesture: () => void;
};

/** 触摸起点坐标（页面坐标系） */
export type TouchPoint = {
  /** 触摸点横坐标 */
  x: number;
  /** 触摸点纵坐标 */
  y: number;
};
