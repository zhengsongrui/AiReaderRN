/**
 * 听书设置底部栏 · 静态样式
 *
 * - 结构与阅读设置弹窗一致：遮罩铺满 + 底部卡片贴底。
 * - 底部安全区留白由组件按运行期 insets 叠加。
 */

import { StyleSheet } from 'react-native';

import { BRAND_COLORS } from '../../../../theme/colors';

export const styles = StyleSheet.create({
  // 全屏容器：卡片贴底，上方为遮罩区域
  container: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  // 遮罩：绝对铺满全屏，点击继续阅读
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
  // 标题：与阅读设置标题同字号字重
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1D2129',
    paddingVertical: 8,
  },
  // 引擎行：标题 + 选项，与阅读设置弹窗的设置行同版式
  engineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E6EB',
  },
  // 行标题：固定宽度让右侧选项对齐
  engineLabel: {
    width: 72,
    fontSize: 14,
    color: '#1D2129',
  },
  // 引擎选项组：靠右横排，空间不足时换行
  engineOptions: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
  },
  // 引擎选项：小号描边按钮，选中态绿边浅绿底
  engineOption: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#D9D9D9',
    backgroundColor: '#FFFFFF',
  },
  engineOptionSelected: {
    borderColor: BRAND_COLORS.BORDER,
    backgroundColor: BRAND_COLORS.SOFT_BG,
  },
  engineOptionText: {
    fontSize: 13,
    color: '#4E5969',
  },
  engineOptionTextSelected: {
    color: BRAND_COLORS.PRIMARY_TEXT,
    fontWeight: '600',
  },
  // 语速提示：音频播放引擎不支持调语速时替代语速步进
  speedHint: {
    paddingVertical: 12,
    fontSize: 13,
    color: '#86909C',
  },
  // 停止按钮：整行浅灰底，红色文字表达停止
  stopButton: {
    marginTop: 12,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#F2F3F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopText: {
    fontSize: 15,
    color: '#F53F3F',
  },
});
