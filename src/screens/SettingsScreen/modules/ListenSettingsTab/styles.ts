/**
 * 听书设置 tab · 静态样式
 *
 * - 卡片式分组：当前引擎选择与引擎参数各自一张白底圆角卡片。
 */

import { StyleSheet } from 'react-native';

import { BRAND_COLORS } from '../../../../theme/colors';

export const styles = StyleSheet.create({
  // 滚动容器：占满 tab 内容区
  scroll: {
    flex: 1,
  },
  // 内容内边距：卡片与屏幕边缘留白
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  // 分组卡片：白底圆角
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
    marginBottom: 16,
  },
  // 分组标题
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1D2129',
    marginBottom: 10,
  },
  // 引擎选项行：横向排列，空间不足自动换行
  engineOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  // 引擎选项按钮：小号描边按钮，选中态绿边浅绿底
  engineOption: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D9D9D9',
    backgroundColor: '#FFFFFF',
  },
  engineOptionSelected: {
    borderColor: BRAND_COLORS.BORDER,
    backgroundColor: BRAND_COLORS.SOFT_BG,
  },
  engineOptionText: {
    fontSize: 14,
    color: '#4E5969',
  },
  engineOptionTextSelected: {
    color: BRAND_COLORS.PRIMARY_TEXT,
    fontWeight: '600',
  },
  // 字段块：标签 + 输入框 / 列表
  field: {
    marginBottom: 10,
  },
  // 字段标签：小号灰字
  fieldLabel: {
    fontSize: 13,
    color: '#86909C',
    marginBottom: 6,
  },
  // 字段标题行：左侧标签 + 右侧操作按钮（如音色列表刷新）
  fieldHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  // 标题行内的标签：与 fieldLabel 同色同字号，间距交由标题行控制
  fieldHeaderLabel: {
    fontSize: 13,
    color: '#86909C',
  },
  // 列表刷新按钮：绿边小按钮，靠右放置
  refreshButton: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: BRAND_COLORS.PRIMARY,
    backgroundColor: '#FFFFFF',
  },
  // 刷新请求进行中：降低不透明度并禁用点击
  refreshButtonDisabled: {
    opacity: 0.4,
  },
  // 刷新按钮文字
  refreshButtonText: {
    fontSize: 12,
    color: BRAND_COLORS.PRIMARY_TEXT,
  },
  // 服务地址输入框：圆角描边
  input: {
    height: 40,
    borderWidth: 1,
    borderColor: '#E5E6EB',
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 14,
    color: '#1D2129',
    backgroundColor: '#F7F8FA',
  },
  // 普通提示文案
  hint: {
    fontSize: 12,
    color: '#86909C',
    marginBottom: 4,
  },
  // 错误提示文案
  errorHint: {
    fontSize: 12,
    color: '#F53F3F',
    marginBottom: 4,
  },
  // 音色选择行：收起时只显示当前音色名，点击弹出选项
  pickerRow: {
    marginTop: 4,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E6EB',
    backgroundColor: '#F7F8FA',
    paddingHorizontal: 10,
  },
  // 当前选中的音色名：过长省略
  pickerValue: {
    flex: 1,
    fontSize: 14,
    color: '#1D2129',
  },
  // 展开提示箭头
  pickerArrow: {
    fontSize: 12,
    color: '#86909C',
    marginLeft: 8,
  },
  // 弹窗容器：全屏，卡片贴底
  pickerContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  // 遮罩：绝对铺满，点击关闭
  pickerBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  // 底部卡片：顶部圆角，列表过长时内部滚动
  pickerSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 12,
    maxHeight: '60%',
  },
  // 弹窗标题：与底部栏标题同版式
  pickerTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1D2129',
    paddingVertical: 8,
  },
  // 选项列表内边距与间距
  pickerListContent: {
    gap: 6,
    paddingBottom: 8,
  },
  // 音色选项：描边卡片，选中态绿边浅绿底
  voiceOption: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E6EB',
    backgroundColor: '#FFFFFF',
  },
  voiceOptionSelected: {
    borderColor: BRAND_COLORS.BORDER,
    backgroundColor: BRAND_COLORS.SOFT_BG,
  },
  // 音色名称
  voiceName: {
    fontSize: 14,
    color: '#1D2129',
  },
  voiceNameSelected: {
    color: BRAND_COLORS.PRIMARY_TEXT,
    fontWeight: '600',
  },
  // 音色附带信息：别名与推理步数
  voiceMeta: {
    fontSize: 12,
    color: '#86909C',
    marginTop: 2,
  },
  // 预取句数设置行：与语速步进控件版式一致
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E6EB',
  },
  stepperLabel: {
    width: 72,
    fontSize: 14,
    color: '#1D2129',
  },
  stepper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  stepButton: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#F2F3F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepButtonDisabled: {
    opacity: 0.4,
  },
  stepText: {
    fontSize: 16,
    lineHeight: 18,
    color: '#1D2129',
  },
  stepperValue: {
    width: 52,
    textAlign: 'center',
    fontSize: 14,
    color: '#4E5969',
  },
  // 滑块行：标签与数值一行，下方为可拖动轨道
  sliderRow: {
    marginBottom: 6,
  },
  // 滑块行头部：左标签右数值
  sliderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  // 滑块标签
  sliderLabel: {
    fontSize: 14,
    color: '#1D2129',
  },
  // 滑块当前值：两位小数
  sliderValue: {
    fontSize: 13,
    color: '#4E5969',
  },
  // 原生滑块：宽度撑满整行，高度压到 36 让行高紧凑（原生默认 48）
  slider: {
    width: '100%',
    height: 36,
    marginTop: 2,
  },
  // 自绘轨道槽：高 4 圆角灰底，宽度由原生滑块拉伸到整行
  sliderBar: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E5E6EB',
    overflow: 'hidden',
  },
  // 自绘绿色进度：高度跟随轨道槽，宽度按当前值百分比
  sliderFill: {
    height: '100%',
    backgroundColor: BRAND_COLORS.PRIMARY,
  },
  // 自绘拇指：绿色圆点，位置由原生滑块按当前值定位
  sliderKnob: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: BRAND_COLORS.PRIMARY,
  },
  // 试听区：与上方设置项留出生距，失败提示紧跟按钮
  previewBlock: {
    marginTop: 8,
    marginBottom: 10,
  },
  // 试听按钮：绿边小按钮，靠左放置
  previewButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: BRAND_COLORS.PRIMARY,
    backgroundColor: '#FFFFFF',
  },
  // 试听中：浅绿底，提示可再次点击停止
  previewButtonActive: {
    backgroundColor: BRAND_COLORS.SOFT_BG,
  },
  previewButtonText: {
    fontSize: 14,
    color: BRAND_COLORS.PRIMARY_TEXT,
  },
  previewButtonTextActive: {
    fontWeight: '600',
  },
});
