/**
 * 阅读页外观设置 · 取值与样式工具
 *
 * - 只服务阅读页正文与阅读设置弹窗，因此归档在 reader 场景。
 * - 全部为纯函数，不依赖 React 组件，便于单元测试。
 */

import type { ReaderSettings } from '../../types/reader.types';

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
 * 用途：顶栏 / 翻章栏浮层的遮挡底色（浮层必须不透明，否则正文会透出来）。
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
 * 阅读区半透明色罩：返回带透明度的 rgba，叠在壁纸之上、正文之下。
 *
 * - 页面白底 + 该色罩的结果与 getReaderBackground 的实色混合完全一致（无壁纸时观感不变）。
 * - 有壁纸时透明度越低，壁纸越清晰：相当于「白色 → 壁纸 → 半透明背景色 → 正文」的层级。
 */
export function getReaderScrimColor(settings: ReaderSettings): string {
  const [red, green, blue] = parseHexColor(settings.backgroundColor);
  const alpha = clamp(settings.backgroundOpacity, 0, 1);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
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
