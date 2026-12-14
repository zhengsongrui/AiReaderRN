/**
 * 阅读页 · 翻章栏样式
 *
 * 只放翻章栏自身的版式，底部安全区留白由组件按运行期传入的 bottomInset 动态叠加。
 */

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  // 翻章栏容器：两个按钮横排，顶部发丝分隔
  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E6EB',
  },
  // 翻章按钮：平分宽度
  navButton: {
    flex: 1,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#F2F3F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 边界章节禁用态
  navButtonDisabled: {
    opacity: 0.45,
  },
  navText: {
    fontSize: 15,
    color: '#1D2129',
  },
});
