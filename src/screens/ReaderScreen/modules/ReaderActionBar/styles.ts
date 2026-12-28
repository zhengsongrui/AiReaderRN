/**
 * 底部操作栏样式
 *
 * - 浮层贴住屏幕左、右、下三边，不再留左右与底部间距。
 * - 主栏为深色底栏，固定两行：上行两等分入口，下行三等分入口。
 * - 主栏就是模块最外层：顶部圆角、行间发丝分割线，底部铺满安全区。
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
  // 主栏：两行入口的深色底栏，顶部两角圆角，底部直角
  bar: {
    paddingTop: 6,
    paddingHorizontal: 4,
    backgroundColor: PILL_COLOR,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    // 阴影用于和正文区分层级；贴底后只需向上投影
    elevation: 12,
  },
  // 单行容器：入口横向等分
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  // 行间分割线：发丝横线，区分上下两行入口
  rowDivider: {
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
});
