/**
 * 听书设置 tab · 静态样式
 *
 * - 卡片式分组：当前引擎选择与引擎参数各自一张白底圆角卡片。
 */

import { StyleSheet } from 'react-native';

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
  // 引擎选项按钮：小号描边按钮，选中态蓝边浅蓝底
  engineOption: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D9D9D9',
    backgroundColor: '#FFFFFF',
  },
  engineOptionSelected: {
    borderColor: '#1668DC',
    backgroundColor: '#E8F3FF',
  },
  engineOptionText: {
    fontSize: 14,
    color: '#4E5969',
  },
  engineOptionTextSelected: {
    color: '#1668DC',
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
  // 音色列表容器
  voiceList: {
    marginTop: 4,
    gap: 6,
  },
  // 音色选项：描边卡片，选中态蓝边浅蓝底
  voiceOption: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E6EB',
    backgroundColor: '#FFFFFF',
  },
  voiceOptionSelected: {
    borderColor: '#1668DC',
    backgroundColor: '#E8F3FF',
  },
  // 音色名称
  voiceName: {
    fontSize: 14,
    color: '#1D2129',
  },
  voiceNameSelected: {
    color: '#1668DC',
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
});
