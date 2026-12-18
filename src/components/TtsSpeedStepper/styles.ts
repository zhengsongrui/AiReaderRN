/**
 * 听书语速步进控件 · 静态样式
 *
 * - 版式与阅读设置弹窗的设置行保持一致：发丝分隔线 + 右侧档位按钮。
 */

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  // 设置行：标题 + 控件横排
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E6EB',
  },
  // 行标题：固定宽度让右侧控件对齐
  label: {
    width: 72,
    fontSize: 14,
    color: '#1D2129',
  },
  // 档位控件：− 值 + 靠右排列
  stepper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  // 档位按钮：浅灰圆角方块
  stepButton: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#F2F3F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 到达边界：按钮置灰并禁用点击
  stepButtonDisabled: {
    opacity: 0.4,
  },
  stepText: {
    fontSize: 16,
    lineHeight: 18,
    color: '#1D2129',
  },
  // 当前值：固定宽度，避免数值变化时按钮左右跳动
  value: {
    width: 52,
    textAlign: 'center',
    fontSize: 14,
    color: '#4E5969',
  },
});
