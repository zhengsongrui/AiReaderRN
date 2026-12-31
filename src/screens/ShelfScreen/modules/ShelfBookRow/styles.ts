/**
 * 书架条目卡片行 · 静态样式
 *
 * - 从 ShelfBookRow.tsx 拆出，仅承载 StyleSheet 定义，不含组件逻辑。
 * - 组件内只引用 styles.xxx；若后续出现依赖运行期的动态样式，仍保留在组件内联叠加。
 */

import { StyleSheet } from 'react-native';

import { BRAND_COLORS } from '../../../../theme/colors';

/** 卡片行样式集合：布局、封面占位、文本层级与右侧省略标识 */
export const styles = StyleSheet.create({
  // 卡片行：横排布局，条目间视觉留白由列表分隔配置控制
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  // 封面占位块：固定正方形浅色底、圆角
  cover: {
    width: 52,
    height: 68,
    borderRadius: 6,
    backgroundColor: BRAND_COLORS.COVER_BG,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  // 封面占位首字：主题绿深字，仅为视觉示意非封面图
  coverText: {
    fontSize: 22,
    fontWeight: '600',
    color: BRAND_COLORS.PRIMARY_TEXT,
  },
  // 中部文本区：占满标题与大小两行，右侧留给"···"
  info: {
    flex: 1,
    justifyContent: 'center',
  },
  // 书名：偏大深色单行，超长省略
  name: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1F2329',
  },
  // 大小 / 解析状态：偏小灰色辅助信息
  size: {
    marginTop: 4,
    fontSize: 12,
    color: '#8A9099',
  },
  // 精校中一行：左侧百分比、右侧"取消"，两端对齐
  polishRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  // 行内"取消"：比辅助信息更深一点，点击热区由 hitSlop 撑开
  cancelText: {
    marginTop: 4,
    fontSize: 12,
    color: '#5A6068',
  },
  // 解析进度轨道：2px 细条，避免进度出现时行高大幅变化
  progressTrack: {
    height: 2,
    marginTop: 6,
    borderRadius: 1,
    backgroundColor: '#E3E6EA',
    overflow: 'hidden',
  },
  // 解析进度填充：宽度由组件按百分比动态给定
  progressFill: {
    height: 2,
    borderRadius: 1,
    backgroundColor: BRAND_COLORS.PRIMARY,
  },
  // 右侧"···"按钮：只做点击热区，视觉仍由内部文本承担
  moreButton: {
    paddingLeft: 8,
  },
  // 右侧"···"文本：深灰
  more: {
    fontSize: 18,
    color: '#5A6068',
  },
});
