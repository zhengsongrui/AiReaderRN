/**
 * 左侧抽屉样式
 *
 * - 面板宽度按屏宽比例给，平板用 maxWidth 收住；组件按同一规则计算左滑出距离。
 * - 面板与遮罩由动画驱动显隐，样式只负责最终尺寸与外观。
 * - 行高固定为 44，与组件内的 CHAPTER_ROW_HEIGHT 保持一致。
 */

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
  },
  // 遮罩：绝对铺满，透明度由动画进度控制
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  // 遮罩内的点击层：撑满遮罩区域，负责响应关闭
  backdropPress: {
    flex: 1,
  },
  // 左侧面板：占屏宽 82%，右侧圆角 + 阴影
  panel: {
    width: '82%',
    maxWidth: 360,
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderTopRightRadius: 16,
    borderBottomRightRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOpacity: 0.15,
    shadowRadius: 16,
    shadowOffset: { width: 4, height: 0 },
    elevation: 16,
  },
  // 底部 tab 行：两个 tab 平分宽度，上边框与内容区分隔；底部安全区留白由组件动态叠加
  tabs: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E6EB',
  },
  // 单个 tab：自身固定 48 高，避免被 tabs 的底部安全区内边距压缩
  tab: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: {
    fontSize: 15,
    color: '#86909C',
  },
  tabTextActive: {
    fontWeight: '600',
    color: '#1D2129',
  },
  // 激活指示条：贴在 tab 顶部（tab 栏已在面板底部，指示条朝内容区）
  tabIndicator: {
    position: 'absolute',
    top: 0,
    width: 24,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#1D2129',
  },
  // tab 内容区：目录列表或空态撑满 tab 栏以外的剩余高度
  content: {
    flex: 1,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  emptyText: {
    fontSize: 15,
    color: '#86909C',
  },
  // 章节行：固定 44 高，供 getItemLayout 精确计算
  row: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  rowActive: {
    backgroundColor: '#F2F3F5',
  },
  rowIndex: {
    width: 40,
    fontSize: 13,
    color: '#86909C',
  },
  rowTitle: {
    flex: 1,
    fontSize: 15,
    color: '#4E5969',
  },
  rowTextActive: {
    fontWeight: '600',
    color: '#1D2129',
  },
  // 书签行：左侧为跳转区，右侧固定删除按钮
  bookmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#F2F3F5',
  },
  bookmarkInfo: {
    flex: 1,
    paddingVertical: 12,
  },
  bookmarkTitle: {
    fontSize: 13,
    color: '#86909C',
  },
  bookmarkExcerpt: {
    marginTop: 4,
    fontSize: 15,
    color: '#4E5969',
  },
  bookmarkDelete: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  bookmarkDeleteText: {
    fontSize: 13,
    color: '#F53F3F',
  },
  footerHint: {
    paddingVertical: 16,
    fontSize: 13,
    color: '#86909C',
    textAlign: 'center',
  },
});
