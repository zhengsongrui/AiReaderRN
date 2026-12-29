/**
 * 壁纸管理 tab · 静态样式
 *
 * - 汇总行 + 3 列方块缩略图网格，与设置页整体浅灰底一致。
 * - 网格列数 / 间距 / 外边距导出给组件，方块边长按屏宽现算，避免写死分辨率。
 */

import { StyleSheet } from 'react-native';

import { BRAND_COLORS } from '../../../../theme/colors';

/** 网格列数：3 列得到「中型」方块缩略图 */
export const GRID_COLUMNS = 3;
/** 网格横向 / 纵向间距 */
export const GRID_GAP = 10;
/** 内容区外边距：与缓存管理 tab 的 16 保持一致 */
export const GRID_PADDING = 16;

export const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    padding: GRID_PADDING,
  },
  // 汇总行：左侧张数统计，右侧上传按钮
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  summaryText: {
    fontSize: 13,
    color: '#4E5969',
  },
  // 上传按钮：主题绿文字按钮
  upload: {
    fontSize: 13,
    fontWeight: '600',
    color: BRAND_COLORS.PRIMARY_TEXT,
  },
  // 上传中：置灰禁用态
  uploadDisabled: {
    color: '#C9CDD4',
  },
  // 加载 / 空态文案
  hint: {
    paddingVertical: 32,
    textAlign: 'center',
    fontSize: 14,
    color: '#86909C',
  },
  // 缩略图网格：固定列数 + 自动换行
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  // 单个方块外壳：尺寸由组件按屏宽现算传入，负责拖拽位移与浮起层级
  tile: {
    borderRadius: 8,
  },
  // 拖拽中：提升层级，视觉上浮起
  tileDragging: {
    zIndex: 10,
    elevation: 6,
  },
  // 方块按压面：铺满外壳，承载点击与长按手势
  tileFace: {
    flex: 1,
  },
  // 缩略图：铺满方块，裁剪为 cover；浅灰底在图片加载前占位
  thumb: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
    backgroundColor: '#E5E6EB',
  },
  // 已启用内边框：紧贴方块内侧描边，不改变方块尺寸
  selectedBorder: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: BRAND_COLORS.PRIMARY,
  },
  // 右下角打钩徽标：主题绿圆底 + 白色对勾
  checkBadge: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BRAND_COLORS.PRIMARY,
  },
  // 对勾：行高收紧避免在小圆里垂直偏移
  checkTick: {
    fontSize: 12,
    lineHeight: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  // 右上角删除按钮：深色半透明圆底 + 白色叉号
  deleteButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  // 底部操作说明
  tip: {
    marginTop: 16,
    textAlign: 'center',
    fontSize: 12,
    color: '#86909C',
  },
});
