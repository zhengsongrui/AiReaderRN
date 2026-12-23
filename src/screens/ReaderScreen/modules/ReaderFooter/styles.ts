/**
 * 阅读页 · 翻章栏样式
 *
 * 只放翻章栏自身的版式，底部安全区留白由组件按运行期传入的 bottomInset 动态叠加。
 */

import { StyleSheet } from 'react-native';

import {
  FOOTER_BUTTON_HEIGHT,
  FOOTER_VERTICAL_PADDING,
} from './footer.constants';

export const styles = StyleSheet.create({
  // 翻章栏容器：按钮分列两侧、计数居中，顶部发丝分隔
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: FOOTER_VERTICAL_PADDING,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E6EB',
  },
  // 翻章按钮：小号描边按钮
  navButton: {
    height: FOOTER_BUTTON_HEIGHT,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C9CDD4',
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 边界章节禁用态
  navButtonDisabled: {
    opacity: 0.45,
  },
  navText: {
    fontSize: 13,
    color: '#1D2129',
  },
  // 章节计数：夹在两个按钮中间
  counter: {
    fontSize: 13,
    color: '#86909C',
  },
});
