/**
 * 精校设置 tab · 静态样式
 *
 * - 与听书设置 tab 同风格：白底圆角卡片分组 + 小号灰字标签 + 浅底输入框。
 * - 主题绿统一引用 BRAND_COLORS，不写死十六进制值。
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
    paddingBottom: 12,
    marginBottom: 16,
  },
  // 分组标题
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1D2129',
    marginBottom: 10,
  },
  // 字段块：标签 + 输入框
  field: {
    marginBottom: 8,
  },
  // 字段标签：小号灰字
  fieldLabel: {
    fontSize: 13,
    color: '#86909C',
    marginBottom: 6,
  },
  // 输入框：圆角描边浅底
  input: {
    height: 40,
    borderWidth: 1,
    borderColor: '#E5E6EB',
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 14,
    color: '#1D2129',
    backgroundColor: '#F7F8FA',
    marginBottom: 8,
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
  // 保存行：按钮靠右
  saveRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  // 主按钮：主题绿填充
  primaryButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: BRAND_COLORS.PRIMARY,
  },
  // 主按钮禁用态：降低不透明度
  buttonDisabled: {
    opacity: 0.4,
  },
  // 主按钮文字
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  // 次按钮：绿边白底
  ghostButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: BRAND_COLORS.PRIMARY,
    backgroundColor: '#FFFFFF',
  },
  // 次按钮文字
  ghostButtonText: {
    fontSize: 13,
    color: BRAND_COLORS.PRIMARY_TEXT,
  },
  // 危险按钮：浅红边白底
  dangerButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F53F3F',
    backgroundColor: '#FFFFFF',
  },
  // 危险按钮文字
  dangerButtonText: {
    fontSize: 13,
    color: '#F53F3F',
  },
  // 模型条目：白底卡片内的一行配置
  modelItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#F2F3F5',
    backgroundColor: '#FBFBFC',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  // 模型条目左侧信息区
  modelInfo: {
    flex: 1,
    marginRight: 8,
  },
  // 模型名称：主文案
  modelName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1D2129',
  },
  // 请求地址：次要文案，过长省略
  modelUrl: {
    fontSize: 12,
    color: '#86909C',
    marginTop: 2,
  },
  // KEY 状态：不展示明文
  modelKey: {
    fontSize: 12,
    color: '#86909C',
    marginTop: 2,
  },
  // 模型条目右侧操作区
  modelActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  // 新增 / 编辑表单：卡片内的浅底区块
  form: {
    borderRadius: 10,
    backgroundColor: '#F7F8FA',
    padding: 12,
    marginBottom: 4,
  },
  // 表单底部按钮行：右对齐
  formActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  // 添加模型按钮：虚线描边占位
  addButton: {
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: BRAND_COLORS.BORDER,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BRAND_COLORS.SOFT_BG,
  },
  // 添加模型按钮文字
  addButtonText: {
    fontSize: 14,
    color: BRAND_COLORS.PRIMARY_TEXT,
  },
  // 进入 AI 精校按钮：整行主按钮
  enterButton: {
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BRAND_COLORS.PRIMARY,
  },
  // 进入 AI 精校按钮文字
  enterButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
