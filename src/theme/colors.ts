/**
 * 全局品牌配色（绿白主题）
 *
 * - 取 Tailwind CSS Emerald 色阶（绿白 UI 最常用的现成色板），作为全 App 唯一的绿色来源。
 * - 改动主题色只改这里；各页面样式与常量统一引用 BRAND_COLORS，不再散落十六进制色值。
 * - 分两类绿：PRIMARY 用于填充（进度条、勾选框、主按钮底等）；PRIMARY_TEXT 用于白底文字与图标，
 *   比 PRIMARY 深一档以保证 13~14px 文字在白底上的可读性。
 */

/** 品牌绿色 token */
export const BRAND_COLORS = {
  /** 主色（emerald-500）：进度条 / 滑块填充、勾选框已选底、主按钮底、选中指示线、解析进度条 */
  PRIMARY: '#10B981',
  /** 主色文字与图标（emerald-600）：白底上的文字按钮、选中文字、图标着色 */
  PRIMARY_TEXT: '#059669',
  /** 主色浅底（emerald-50）：选中项底色（引擎 / 音色 / 字号 / 听书弹层 chip、试听激活） */
  SOFT_BG: '#ECFDF5',
  /** 主色浅描边（emerald-200）：选中项描边 */
  BORDER: '#A7F3D0',
  /** 封面占位浅底（emerald-100）：书架条目封面占位块 */
  COVER_BG: '#D1FAE5',
} as const;
