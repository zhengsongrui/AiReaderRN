/**
 * 缓存管理 tab · 静态样式
 *
 * - 汇总行 + 白底卡片列表，与设置页整体浅灰底一致。
 */

import { StyleSheet } from 'react-native';

/** 危险色：清空 */
const DANGER_COLOR = '#F53F3F';

export const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
  },
  // 汇总行：左侧统计文案，右侧全部清空
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  summaryText: {
    fontSize: 13,
    color: '#4E5969',
  },
  clearAll: {
    fontSize: 13,
    color: DANGER_COLOR,
  },
  clearAllDisabled: {
    color: '#C9CDD4',
  },
  // 说明 / 空态文案
  hint: {
    paddingVertical: 32,
    textAlign: 'center',
    fontSize: 14,
    color: '#86909C',
  },
  // 书目卡片列表
  list: {
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E6EB',
    gap: 12,
  },
  rowMain: {
    flex: 1,
  },
  bookName: {
    fontSize: 15,
    color: '#1D2129',
  },
  bookMeta: {
    marginTop: 4,
    fontSize: 12,
    color: '#86909C',
  },
  clearBook: {
    fontSize: 13,
    color: DANGER_COLOR,
  },
  arrow: {
    fontSize: 16,
    color: '#86909C',
  },
});
