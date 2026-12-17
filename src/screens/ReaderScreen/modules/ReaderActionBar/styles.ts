/**
 * 底部操作栏样式
 *
 * - 浮层贴住屏幕左、右、下三边，不再留左右与底部间距。
 * - 主栏为深色底栏，五个入口等分并带图标；更多面板紧贴主栏顶部，同一底色。
 * - 主栏与更多面板视为同一个模块：圆角只出现在模块最外层（顶部），
 *   两者之间用一条发丝横向分割线区分，模块底部为直角。
 */

import { StyleSheet } from 'react-native';

/** 底栏底色：略透明深灰，正文滚动时仍能看清 */
const PILL_COLOR = 'rgba(32, 36, 42, 0.96)';
/** 分隔线：白色低透明度发丝线 */
const DIVIDER_COLOR = 'rgba(255, 255, 255, 0.18)';

export const styles = StyleSheet.create({
  // 浮层容器：贴住屏幕左右与底部，高度由内部内容决定
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  // 主栏：四等分按钮的深色底栏；自身不带圆角，避免和更多面板叠出两层卡片
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 6,
    paddingHorizontal: 4,
    backgroundColor: PILL_COLOR,
    // 阴影用于和正文区分层级；贴底后只需向上投影
    elevation: 12,
  },
  // 更多面板收起时，主栏就是模块最上层，由它提供顶部圆角
  barTopRounded: {
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
  },
  // 更多面板展开时：主栏顶部一条发丝分割线，形成上下两块的分界，整体仍是一个模块
  barDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: DIVIDER_COLOR,
  },
  // 单个入口：等分宽度，图标在上、文字在下
  item: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  // 条目分隔线：细竖线，避免相邻图标与文字贴在一起
  itemDivider: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: DIVIDER_COLOR,
  },
  // 图标：用字形代替图片资源，随文字颜色走
  icon: {
    fontSize: 17,
    lineHeight: 19,
    color: '#F2F3F5',
  },
  // 入口文案：浅色小字，配合图标表达功能
  itemText: {
    fontSize: 11,
    lineHeight: 13,
    color: '#F2F3F5',
  },
  // 更多面板：紧贴主栏顶部，无外边距，顶部两角圆角
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    backgroundColor: PILL_COLOR,
  },
  // 更多面板中的单个按钮：平分宽度，与主栏按钮同高
  moreItem: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
});
