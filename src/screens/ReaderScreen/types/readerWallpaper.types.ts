/**
 * 阅读页壁纸层业务类型
 *
 * - 只服务阅读页的 ReaderWallpaper 组件：壁纸数据与正文滚动度量。
 * - 壁纸条目类型 WallpaperItem 是跨业务公共类型，放在公共 types。
 */

import type { Animated } from 'react-native';

import type { WallpaperItem } from '../../../types/wallpaper.types';

/** 阅读页壁纸层组件属性 */
export type ReaderWallpaperProps = {
  /** 已启用壁纸：按展示顺序（排序值升序） */
  wallpapers: WallpaperItem[];
  /** 屏幕宽度：壁纸展示宽度，也是等比换算高度的基准 */
  screenWidth: number;
  /** 正文可视区高度：壁纸组合可移动距离按它计算 */
  viewportHeight: number;
  /** 正文内容总高度（估算）：与滚动条同源 */
  contentHeight: number;
  /** 正文滚动偏移：用于把滚动百分比映射成壁纸位移 */
  scrollY: Animated.Value;
};
