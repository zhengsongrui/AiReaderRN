/**
 * 阅读页外观设置 · 默认值、预设色板与取值范围常量
 *
 * - 只放静态配置，不包含计算逻辑；取值与样式映射放在 readerStyle.ts。
 * - 被 APP 初始化、外观设置 Hook 与阅读设置弹窗共用，修改默认值只需改这里。
 */

import type {
  ReaderFontWeight,
  ReaderSettings,
} from '../../types/reader.types';

/**
 * 默认外观：米黄纸底 + 深色字，字号与行高按长文阅读舒适度取值。
 * 首次启动由 APP 初始化写入数据库；读取不到设置时也用它兜底。
 */
export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  backgroundColor: '#F5EFE0',
  backgroundOpacity: 1,
  fontSize: 18,
  fontWeight: 'normal',
  fontColor: '#1D2129',
  lineHeight: 32,
  paragraphSpacing: 16,
};

/** 背景色板：预置有限色，避免自由取色导致正文不可读 */
export const BACKGROUND_COLORS: string[] = [
  '#FFFFFF',
  '#F5EFE0',
  '#E8F0E4',
  '#ECFDF5',
  '#F3E8F5',
  '#2B2B2B',
];

/** 字体色板：浅底配深字，切到深色背景时可改为白色 */
export const FONT_COLORS: string[] = [
  '#1D2129',
  '#000000',
  '#5A6472',
  '#8B5A2B',
  '#2E5A48',
  '#FFFFFF',
];

/** 字体粗细档位：value 入库，label 供设置弹窗展示 */
export const FONT_WEIGHT_OPTIONS: {
  value: ReaderFontWeight;
  label: string;
}[] = [
  { value: 'normal', label: '常规' },
  { value: 'bold', label: '加粗' },
];

/** 字号范围与步长（px） */
export const FONT_SIZE_MIN = 12;
export const FONT_SIZE_MAX = 28;
export const FONT_SIZE_STEP = 1;

/** 行高范围与步长（px） */
export const LINE_HEIGHT_MIN = 16;
export const LINE_HEIGHT_MAX = 48;
export const LINE_HEIGHT_STEP = 2;

/** 段间距范围与步长（px） */
export const PARAGRAPH_SPACING_MIN = 0;
export const PARAGRAPH_SPACING_MAX = 32;
export const PARAGRAPH_SPACING_STEP = 4;

/** 背景不透明度范围与步长：最低 30%，避免完全透明后看不出所选颜色 */
export const OPACITY_MIN = 0.3;
export const OPACITY_MAX = 1;
export const OPACITY_STEP = 0.1;
