/**
 * 阅读壁纸纯函数：排布与顺序
 *
 * - 不依赖 React / React Native，便于单元测试。
 * - 排布：多张壁纸竖向排列成一条组合，宽度铺满屏幕、高度按原图宽高比换算；
 *   组合总高用于把正文滚动百分比映射成壁纸位移（正文触顶壁纸触顶、正文触底壁纸触底）。
 * - 顺序：sortOrder 全局唯一升序，阅读页只取 enabled 项按它自上而下排列。
 */

import type { WallpaperItem } from '../../../types/wallpaper.types';

/** 竖向组合中的一块壁纸：保留原条目并附带换算后的展示高度 */
export type WallpaperTile = {
  /** 原始壁纸条目 */
  item: WallpaperItem;
  /** 按屏幕宽度等比换算后的展示高度（与屏幕宽度同一单位） */
  height: number;
};

/** 壁纸竖向组合：各块高度与组合总高 */
export type WallpaperStrip = {
  /** 自上而下的壁纸块 */
  tiles: WallpaperTile[];
  /** 组合总高：用于计算壁纸可移动距离 */
  totalHeight: number;
};

/**
 * 把已启用壁纸换算成竖向组合。
 *
 * @param wallpapers 已启用壁纸，顺序即自上而下的排列顺序
 * @param screenWidth 展示宽度（屏宽）
 */
export function buildWallpaperStrip(
  wallpapers: ReadonlyArray<WallpaperItem>,
  screenWidth: number,
): WallpaperStrip {
  const tiles = wallpapers.map(item => ({
    item,
    // 宽度铺满屏幕、高度按原图宽高比换算；宽高非法取 0，避免除零得到 Infinity
    height:
      item.width > 0 && item.height > 0 && screenWidth > 0
        ? (screenWidth * item.height) / item.width
        : 0,
  }));
  const totalHeight = tiles.reduce((total, tile) => total + tile.height, 0);
  return { tiles, totalHeight };
}

/**
 * 按新的完整顺序重排壁纸，返回带新排序值、按排序值升序排列的完整列表。
 *
 * - 整表重排：新顺序即完整壁纸列表顺序（含未启用项），阅读页取其中已启用项展示。
 * - 排序值统一归一下标：返回值数组顺序即展示顺序，调用方无需再排序。
 * - 新顺序与原列表 id 集合不一致（数量 / 成员 / 重复）时原样返回，防止脏数据破坏顺序。
 */
export function applyReorder(
  wallpapers: ReadonlyArray<WallpaperItem>,
  orderedIds: ReadonlyArray<number>,
): WallpaperItem[] {
  const byId = new Map(wallpapers.map(item => [item.id, item]));
  // 数量 / 成员 / 重复任一不符都视为脏数据：原样返回
  if (
    new Set(orderedIds).size !== wallpapers.length ||
    orderedIds.some(id => !byId.has(id))
  ) {
    return [...wallpapers];
  }
  const next: WallpaperItem[] = [];
  orderedIds.forEach((id, index) => {
    const item = byId.get(id);
    if (item) {
      // 排序值归一下标：数组顺序即自上而下顺序
      next.push(
        item.sortOrder === index ? item : { ...item, sortOrder: index },
      );
    }
  });
  return next;
}
