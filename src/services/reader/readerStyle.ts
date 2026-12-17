/**
 * 阅读页外观设置 · 默认值、预设色板与取值工具
 *
 * - 只服务阅读页正文与阅读设置弹窗，因此归档在 reader 场景。
 * - 全部为纯函数 / 常量，不依赖 React 组件，便于单元测试。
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
  '#E3EEF9',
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

/** 把数值夹取到 [min, max] 内（仅本文件使用） */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * 按步长取整并夹取边界。
 *
 * 先四舍五入到最近的步长格点，再夹取到范围，保证结果既是合法格点也不越界；
 * toFixed(2) 用于消除 0.1 这类步长产生的浮点误差。
 */
export function stepValue(
  value: number,
  step: number,
  min: number,
  max: number,
): number {
  const stepped = Math.round(value / step) * step;
  return clamp(Number(stepped.toFixed(2)), min, max);
}

/** 解析 #RGB / #RRGGBB 为 RGB 三个通道 */
function parseHexColor(hex: string): [number, number, number] {
  const normalized = hex.replace('#', '');
  // #ABC 展开成 #AABBCC，统一按 6 位解析
  const full =
    normalized.length === 3
      ? normalized
          .split('')
          .map(char => char + char)
          .join('')
      : normalized;
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ];
}

/**
 * 阅读区背景：把背景色按不透明度与白色混合成实色。
 *
 * 不直接返回 rgba：透明结果会叠加在导航容器 / 系统主题底色上，各平台观感不一致；
 * 预先与白色混合后得到确定的实色，也避免正文与背景之间多出一层。
 */
export function getReaderBackground(settings: ReaderSettings): string {
  const [red, green, blue] = parseHexColor(settings.backgroundColor);
  const alpha = clamp(settings.backgroundOpacity, 0, 1);
  // 透明度越低，颜色越接近白色
  const blend = (channel: number) =>
    Math.round(channel * alpha + 255 * (1 - alpha));
  return `rgb(${blend(red)}, ${blend(green)}, ${blend(blue)})`;
}

/**
 * 正文文本样式：字号、行高、字重、字色与段间距。
 *
 * 返回新对象，供阅读页 useMemo 缓存；设置未变化时引用稳定，段落 memo 不会重渲。
 */
export function getReaderTextStyle(settings: ReaderSettings) {
  return {
    fontSize: settings.fontSize,
    lineHeight: settings.lineHeight,
    color: settings.fontColor,
    fontWeight: settings.fontWeight,
    marginBottom: settings.paragraphSpacing,
  };
}
