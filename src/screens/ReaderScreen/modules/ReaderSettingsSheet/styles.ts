/**
 * 阅读设置弹窗 · 静态样式
 *
 * - 只承载 StyleSheet 定义，底部安全区留白由组件按运行期 insets 叠加。
 * - 每行最小 40 高、发丝分隔线，色板与档位两种控件共用同一套行版式。
 */

import { StyleSheet } from 'react-native';

import { BRAND_COLORS } from '../../../../theme/colors';
import {
  WALLPAPER_SQUARE_GAP,
  WALLPAPER_SQUARE_SIZE,
} from './wallpaperSort.constants';

export const styles = StyleSheet.create({
  // 全屏容器：卡片贴底，上方为遮罩区域
  container: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  // 遮罩：绝对铺满全屏，点击关闭
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  // 底部卡片：顶部两角圆角，与屏幕两侧贴合
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  // 标题行：左标题右“完成”
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 0,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1D2129',
  },
  done: {
    fontSize: 14,
    color: BRAND_COLORS.PRIMARY_TEXT,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  // 设置行：标题 + 控件，压缩行高以在一屏内展示全部七项
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 40,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E6EB',
  },
  // 行标题：固定宽度让右侧控件对齐
  label: {
    width: 72,
    fontSize: 14,
    color: '#1D2129',
  },
  // 色板：右侧排布，空间不足时自动换行
  colors: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
    paddingVertical: 2,
  },
  // 色块：圆形，常态浅灰描边保证白色块可见
  swatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D9D9D9',
  },
  // 选中态：加粗主题绿描边；追加在动态背景之后，只覆盖边框
  swatchSelected: {
    borderWidth: 2,
    borderColor: BRAND_COLORS.PRIMARY,
  },
  // 选项组：字重档位靠右横排
  options: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  // 选项按钮：小号描边按钮，选中态覆盖绿边与浅绿底
  option: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#D9D9D9',
    backgroundColor: '#FFFFFF',
  },
  optionSelected: {
    borderColor: BRAND_COLORS.BORDER,
    backgroundColor: BRAND_COLORS.SOFT_BG,
  },
  optionText: {
    fontSize: 13,
    color: '#4E5969',
  },
  optionTextSelected: {
    color: BRAND_COLORS.PRIMARY_TEXT,
    fontWeight: '600',
  },
  // 档位控件：− 值 + 靠右排列
  stepper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  // 档位按钮：缩小为 28 的浅灰圆角块，减少行高占用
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
  // 壁纸行右侧区域：缩略图滚动区 + 设置按钮，整体靠右对齐
  wallpaperRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    paddingVertical: 6,
  },
  // 无已启用壁纸时的提示文案
  wallpaperEmpty: {
    fontSize: 13,
    color: '#86909C',
  },
  // 缩略图横向滚动区：占满剩余宽度，数量多时可横向滚动查看
  wallpaperScroll: {
    flexGrow: 1,
    flexShrink: 1,
  },
  // 滚动内容：数量不足时靠右对齐，与其它行的控件右对齐保持一致
  wallpaperScrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: WALLPAPER_SQUARE_GAP,
    paddingHorizontal: 2,
  },
  // 壁纸方块：与背景色块同尺寸，圆角裁剪裁掉图片边角
  wallpaperSquare: {
    width: WALLPAPER_SQUARE_SIZE,
    height: WALLPAPER_SQUARE_SIZE,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: '#E5E6EB',
  },
  // 拖拽中：提升层级并加主题绿描边，视觉上浮起
  wallpaperSquareDragging: {
    zIndex: 1,
    elevation: 3,
    borderWidth: 2,
    borderColor: BRAND_COLORS.PRIMARY,
  },
  // 缩略图：铺满方块容器
  wallpaperThumb: {
    width: '100%',
    height: '100%',
  },
  // 末尾设置按钮：与方块等高的点击区
  wallpaperSettingsButton: {
    width: WALLPAPER_SQUARE_SIZE,
    height: WALLPAPER_SQUARE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
