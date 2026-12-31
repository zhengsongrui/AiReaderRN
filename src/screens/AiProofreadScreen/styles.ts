/**
 * AI 精校页 · 静态样式
 *
 * - 顶栏与设置页同风格：左返回、中标题、右侧对称占位。
 * - 内容区灰底，各区块由模块自己的样式渲染为白底卡片。
 */

import { StyleSheet } from 'react-native';

import { BRAND_COLORS } from '../../theme/colors';

export const styles = StyleSheet.create({
  // 页面根容器
  screen: {
    flex: 1,
    backgroundColor: '#F2F3F5',
  },
  // 顶栏：左右两端对齐，标题居中
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
  },
  // 返回按钮文字：主题绿
  back: {
    fontSize: 15,
    color: BRAND_COLORS.PRIMARY_TEXT,
  },
  // 页面标题
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: '#1D2129',
  },
  // 右侧占位：与返回按钮等宽，保证标题居中
  headerSpacer: {
    width: 34,
  },
  // 滚动容器
  scroll: {
    flex: 1,
  },
  // 内容内边距：卡片与屏幕边缘留白
  content: {
    padding: 16,
  },
});
