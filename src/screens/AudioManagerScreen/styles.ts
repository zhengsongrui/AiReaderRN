/**
 * 音频管理页 · 静态样式与配色 token
 *
 * - 主题绿统一引用 src/theme/colors 的 BRAND_COLORS，本页只在顶部做一次语义映射。
 * - 填充类用 PRIMARY，白底文字与图标用 PRIMARY_TEXT，兼顾同色系观感与文字可读性。
 * - 顶栏与汇总区白底，列表区浅灰底，章节块为白底卡片。
 * - 安全区由页面按运行期 insets 叠加，不写入本文件。
 */

import { StyleSheet } from 'react-native';

import { BRAND_COLORS } from '../../theme/colors';

/** 本页配色 token：页面语义名映射到全局主题与中性色 */
export const PAGE_COLORS = {
  /** 主色填充：进度条、勾选框已选底、主按钮底 */
  PRIMARY: BRAND_COLORS.PRIMARY,
  /** 主色文字与图标：文字按钮、选中文字、动作图标 */
  PRIMARY_TEXT: BRAND_COLORS.PRIMARY_TEXT,
  /** 主色浅底：引擎 chip 选中底 */
  PRIMARY_SOFT_BG: BRAND_COLORS.SOFT_BG,
  /** 主色描边：引擎 chip 选中描边 */
  PRIMARY_BORDER: BRAND_COLORS.BORDER,
  /** 进度条底轨 */
  TRACK: '#EAECEF',
  /** 危险色：删除 / 终止下载 */
  DANGER: '#E5484D',
  /** 危险浅底：删除所选按钮 */
  DANGER_SOFT_BG: '#FFF0F0',
  /** 主要文字 */
  TEXT: '#1D2129',
  /** 次要文字 */
  TEXT_SUB: '#5A6470',
  /** 弱提示文字 */
  TEXT_MUTED: '#8A939E',
  /** 卡片白底 */
  CARD_BACKGROUND: '#FFFFFF',
  /** 页面浅灰底 */
  PAGE_BACKGROUND: '#F2F3F5',
  /** 分割线 / 普通描边 */
  BORDER: '#E5E6EB',
  /** 输入类控件描边 */
  CONTROL_BORDER: '#D9D9D9',
} as const;

export const styles = StyleSheet.create({
  // 页面根容器：浅灰底，与书架 / 设置页一致
  screen: {
    flex: 1,
    backgroundColor: PAGE_COLORS.PAGE_BACKGROUND,
  },
  // 顶栏：返回 / 标题 / 右侧动作三栏横排
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
    backgroundColor: PAGE_COLORS.CARD_BACKGROUND,
  },
  headerBack: {
    width: 56,
    fontSize: 15,
    color: PAGE_COLORS.TEXT_SUB,
  },
  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    color: PAGE_COLORS.TEXT,
    textAlign: 'center',
  },
  headerAction: {
    width: 68,
    fontSize: 14,
    color: PAGE_COLORS.PRIMARY_TEXT,
    textAlign: 'right',
  },
  // 汇总区：白底，与顶栏同底色
  summary: {
    backgroundColor: PAGE_COLORS.CARD_BACKGROUND,
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: PAGE_COLORS.BORDER,
  },
  engineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 40,
  },
  engineLabel: {
    width: 64,
    fontSize: 14,
    color: PAGE_COLORS.TEXT,
  },
  engineOptions: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
  },
  engineOption: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: PAGE_COLORS.CONTROL_BORDER,
    backgroundColor: PAGE_COLORS.CARD_BACKGROUND,
  },
  engineOptionSelected: {
    borderColor: PAGE_COLORS.PRIMARY_BORDER,
    backgroundColor: PAGE_COLORS.PRIMARY_SOFT_BG,
  },
  engineOptionText: {
    fontSize: 13,
    color: PAGE_COLORS.TEXT_SUB,
  },
  engineOptionTextSelected: {
    color: PAGE_COLORS.PRIMARY_TEXT,
    fontWeight: '600',
  },
  summaryText: {
    marginTop: 6,
    fontSize: 13,
    color: PAGE_COLORS.TEXT_SUB,
  },
  queueText: {
    marginTop: 4,
    fontSize: 12,
    color: PAGE_COLORS.TEXT_MUTED,
  },
  // 队列控制行：全部暂停 / 全部继续 / 终止下载
  controlRow: {
    flexDirection: 'row',
    marginTop: 10,
    gap: 8,
  },
  controlButton: {
    flex: 1,
    height: 36,
    borderRadius: 8,
    backgroundColor: PAGE_COLORS.PAGE_BACKGROUND,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 按钮内图标与文案横排
  controlButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  controlText: {
    fontSize: 13,
    color: PAGE_COLORS.TEXT,
  },
  controlDanger: {
    fontSize: 13,
    color: PAGE_COLORS.DANGER,
  },
  // 批量选择行：全选 / 已选统计 / 下载所选 / 删除所选
  batchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 8,
  },
  selectAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  selectAllText: {
    fontSize: 13,
    color: PAGE_COLORS.TEXT_SUB,
  },
  selectedText: {
    flex: 1,
    fontSize: 12,
    color: PAGE_COLORS.TEXT_MUTED,
  },
  batchActions: {
    flexDirection: 'row',
    gap: 8,
  },
  primaryButton: {
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 8,
    backgroundColor: PAGE_COLORS.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    fontSize: 13,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  dangerButton: {
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 8,
    backgroundColor: PAGE_COLORS.DANGER_SOFT_BG,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerButtonText: {
    fontSize: 13,
    color: PAGE_COLORS.DANGER,
  },
  // 列表区
  list: {
    flex: 1,
  },
  listContent: {
    flexGrow: 1,
    paddingBottom: 16,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: PAGE_COLORS.BORDER,
    marginHorizontal: 16,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 48,
  },
  emptyText: {
    fontSize: 14,
    color: PAGE_COLORS.TEXT_MUTED,
    textAlign: 'center',
  },
  // 章节块
  chapterBlock: {
    backgroundColor: PAGE_COLORS.CARD_BACKGROUND,
  },
  chapterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  chapterMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  // 展开箭头容器：固定宽度，展开时整体旋转 180 度
  chapterArrow: {
    width: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chapterArrowExpanded: {
    transform: [{ rotate: '180deg' }],
  },
  chapterInfo: {
    flex: 1,
  },
  chapterTitle: {
    fontSize: 14,
    color: PAGE_COLORS.TEXT,
  },
  // 进度条：5 高细条，底轨浅灰，填充主题绿
  progressTrack: {
    marginTop: 6,
    height: 5,
    borderRadius: 3,
    backgroundColor: PAGE_COLORS.TRACK,
    overflow: 'hidden',
  },
  progressFill: {
    height: 5,
    borderRadius: 3,
    backgroundColor: PAGE_COLORS.PRIMARY,
  },
  progressText: {
    fontSize: 12,
    color: PAGE_COLORS.TEXT_SUB,
  },
  // 动作区：句子与章节共用同一排小按钮
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  // 图标 + 文案按钮：保证图标与文字垂直居中并留出间距
  actionWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionText: {
    fontSize: 12,
    color: PAGE_COLORS.PRIMARY_TEXT,
  },
  actionDanger: {
    fontSize: 12,
    color: PAGE_COLORS.DANGER,
  },
  statusText: {
    fontSize: 12,
    color: PAGE_COLORS.TEXT_MUTED,
  },
  // 展开的句子列表
  sentenceList: {
    paddingLeft: 38,
    paddingRight: 16,
    paddingBottom: 10,
    backgroundColor: '#FAFAFB',
  },
  sentenceHint: {
    paddingVertical: 10,
    fontSize: 12,
    color: PAGE_COLORS.TEXT_MUTED,
  },
  sentenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 34,
    gap: 8,
  },
  sentenceIndex: {
    width: 22,
    fontSize: 12,
    color: PAGE_COLORS.TEXT_MUTED,
  },
  sentenceText: {
    flex: 1,
    fontSize: 13,
    color: PAGE_COLORS.TEXT,
  },
});
