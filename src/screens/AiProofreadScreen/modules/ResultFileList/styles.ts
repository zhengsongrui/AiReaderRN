/**
 * AI 精校页 · 结果文件区样式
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
  // 标题行：左侧标题 + 右侧刷新按钮
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  // 分组标题
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1D2129',
  },
  // 刷新按钮：绿边小按钮
  refreshButton: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: BRAND_COLORS.PRIMARY,
    backgroundColor: '#FFFFFF',
  },
  // 刷新按钮文字
  refreshButtonText: {
    fontSize: 12,
    color: BRAND_COLORS.PRIMARY_TEXT,
  },
  // 按钮禁用态
  buttonDisabled: {
    opacity: 0.4,
  },
  // 普通提示文案
  hint: {
    fontSize: 12,
    color: '#86909C',
  },
  // 错误提示文案
  errorHint: {
    fontSize: 12,
    color: '#F53F3F',
    marginBottom: 8,
  },
  // 结果行：左侧信息 + 右侧导入按钮
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#F2F3F5',
    backgroundColor: '#FBFBFC',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  // 结果信息区
  fileInfo: {
    flex: 1,
    marginRight: 8,
  },
  // 原文件名
  fileName: {
    fontSize: 14,
    color: '#1D2129',
  },
  // 大小与剩余天数
  fileMeta: {
    fontSize: 12,
    color: '#86909C',
    marginTop: 2,
  },
  // 导入按钮：主题绿填充
  importButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: BRAND_COLORS.PRIMARY,
  },
  // 导入按钮文字
  importButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
