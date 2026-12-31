/**
 * AI 精校页 · 任务进度区样式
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
    paddingBottom: 14,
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
    marginBottom: 4,
  },
  // 成功提示文案
  okHint: {
    fontSize: 12,
    color: BRAND_COLORS.PRIMARY_TEXT,
    marginTop: 8,
  },
  // 错误提示文案
  errorHint: {
    fontSize: 12,
    color: '#F53F3F',
    marginTop: 8,
  },
  // 状态行：状态在左、百分比在右
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  // 状态中文
  statusText: {
    fontSize: 13,
    color: '#1D2129',
    fontWeight: '600',
  },
  // 百分比
  percentText: {
    fontSize: 13,
    color: BRAND_COLORS.PRIMARY_TEXT,
    fontWeight: '600',
  },
  // 进度条轨道
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#F2F3F5',
    overflow: 'hidden',
  },
  // 进度条填充：宽度由组件按百分比注入
  progressFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: BRAND_COLORS.PRIMARY,
  },
  // 明细文案：块数与耗时
  detailText: {
    fontSize: 12,
    color: '#86909C',
    marginTop: 8,
  },
  // 按钮行：两个按钮等宽排列
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
  },
  // 主按钮：开始精校
  primaryButton: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BRAND_COLORS.PRIMARY,
  },
  // 主按钮文字
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  // 停止按钮：白底红边
  stopButton: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#F53F3F',
    backgroundColor: '#FFFFFF',
  },
  // 停止按钮文字
  stopButtonText: {
    fontSize: 14,
    color: '#F53F3F',
  },
  // 按钮禁用态
  buttonDisabled: {
    opacity: 0.4,
  },
});
