/**
 * AI 精校页 · 模型选择区样式
 */

import { StyleSheet } from 'react-native';

import { BRAND_COLORS } from '../../../../theme/colors';

export const styles = StyleSheet.create({
  // 分组卡片：白底圆角
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    marginBottom: 16,
  },
  // 标题行：左侧标题 + 右侧测试按钮
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  // 分组标题
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1D2129',
  },
  // 测试按钮：绿边小按钮
  testButton: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: BRAND_COLORS.PRIMARY,
    backgroundColor: '#FFFFFF',
  },
  // 测试按钮禁用态
  buttonDisabled: {
    opacity: 0.4,
  },
  // 测试按钮文字
  testButtonText: {
    fontSize: 12,
    color: BRAND_COLORS.PRIMARY_TEXT,
  },
  // 普通提示文案
  hint: {
    fontSize: 12,
    color: '#86909C',
    marginBottom: 8,
  },
  // 成功提示文案
  okHint: {
    fontSize: 12,
    color: BRAND_COLORS.PRIMARY_TEXT,
    marginTop: 8,
  },
  // 错误提示文案
  errorHint: {
    fontSize: 12,
    color: '#F53F3F',
    marginTop: 8,
  },
  // 去精校设置按钮：绿边白底
  linkButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: BRAND_COLORS.PRIMARY,
    backgroundColor: '#FFFFFF',
  },
  // 去精校设置按钮文字
  linkButtonText: {
    fontSize: 13,
    color: BRAND_COLORS.PRIMARY_TEXT,
  },
  // 模型行：未选中白底灰边
  modelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E6EB',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  // 模型行选中态：主题绿边 + 浅绿底
  modelRowSelected: {
    borderColor: BRAND_COLORS.BORDER,
    backgroundColor: BRAND_COLORS.SOFT_BG,
  },
  // 模型信息区
  modelInfo: {
    flex: 1,
    marginRight: 8,
  },
  // 模型名称
  modelName: {
    fontSize: 14,
    color: '#1D2129',
  },
  // 模型名称选中态
  modelNameSelected: {
    color: BRAND_COLORS.PRIMARY_TEXT,
    fontWeight: '600',
  },
  // 请求地址：次要文案
  modelUrl: {
    fontSize: 12,
    color: '#86909C',
    marginTop: 2,
  },
  // 已选标记
  selectedMark: {
    fontSize: 12,
    color: BRAND_COLORS.PRIMARY_TEXT,
  },
});
