/**
 * AI 精校页 · 书籍选择区样式
 */

import { StyleSheet } from 'react-native';

import { BRAND_COLORS } from '../../../../theme/colors';

export const styles = StyleSheet.create({
  // 分组卡片：白底圆角
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    marginBottom: 16,
  },
  // 分组标题
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1D2129',
    marginBottom: 10,
  },
  // 普通提示文案
  hint: {
    fontSize: 12,
    color: '#86909C',
  },
  // 书籍行：未选中白底灰边
  bookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E6EB',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  // 书籍行选中态：主题绿边 + 浅绿底
  bookRowSelected: {
    borderColor: BRAND_COLORS.BORDER,
    backgroundColor: BRAND_COLORS.SOFT_BG,
  },
  // 书籍信息区
  bookInfo: {
    flex: 1,
    marginRight: 8,
  },
  // 书名
  bookName: {
    fontSize: 14,
    color: '#1D2129',
  },
  // 书名选中态
  bookNameSelected: {
    color: BRAND_COLORS.PRIMARY_TEXT,
    fontWeight: '600',
  },
  // 文件大小
  bookSize: {
    fontSize: 12,
    color: '#86909C',
    marginTop: 2,
  },
  // 已选标记
  selectedMark: {
    fontSize: 12,
    color: BRAND_COLORS.PRIMARY_TEXT,
  },
});
