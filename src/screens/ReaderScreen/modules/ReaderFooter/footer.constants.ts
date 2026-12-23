/**
 * 翻章栏布局常量（不含底部安全区）
 *
 * - 抽取为常量供翻章栏样式与听书悬浮按钮共用，避免两处各自写死高度导致位置漂移。
 * - 总高度 = 上内边距 + 按钮高度 + 下内边距；底部安全区由组件按运行期 insets 叠加。
 */

/** 翻章栏上下内边距（px） */
export const FOOTER_VERTICAL_PADDING = 12;

/** 翻章按钮高度（px）：与 styles.navButton 保持一致 */
export const FOOTER_BUTTON_HEIGHT = 32;

/** 翻章栏固定高度（不含安全区），供悬浮按钮在其上方定位 */
export const FOOTER_BASE_HEIGHT =
  FOOTER_VERTICAL_PADDING * 2 + FOOTER_BUTTON_HEIGHT;
