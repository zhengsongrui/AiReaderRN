/**
 * 阅读壁纸纯函数单元测试（排布 + 顺序）
 *
 * 覆盖：按屏宽等比换算展示高度、非法尺寸兜底、已启用子集重排、非法顺序原样返回。
 */

import {
  applyEnabledReorder,
  buildWallpaperStrip,
} from '../src/services/reader/wallpaper/wallpaperRules';
import type { WallpaperItem } from '../src/types/wallpaper.types';

/** 构造壁纸条目：只关心排布与顺序相关字段 */
function makeItem(
  id: number,
  sortOrder: number,
  enabled: boolean,
  width = 1000,
  height = 2000,
): WallpaperItem {
  return {
    id,
    fileName: `w${id}.jpg`,
    width,
    height,
    sortOrder,
    enabled,
    createdAt: id,
  };
}

test('按屏宽等比换算每张壁纸高度并累加组合总高', () => {
  const strip = buildWallpaperStrip(
    [makeItem(1, 0, true, 1000, 2000), makeItem(2, 1, true, 2000, 1000)],
    360,
  );
  // 竖图 1:2 → 720；横图 2:1 → 180
  expect(strip.tiles.map(tile => tile.height)).toEqual([720, 180]);
  expect(strip.tiles.map(tile => tile.item.id)).toEqual([1, 2]);
  expect(strip.totalHeight).toBe(900);
});

test('宽高或屏宽非法时高度按 0 处理，不产生 Infinity', () => {
  const strip = buildWallpaperStrip(
    [
      makeItem(1, 0, true, 0, 100),
      makeItem(2, 1, true, 100, 0),
      makeItem(3, 2, true, 100, 100),
    ],
    0,
  );
  expect(strip.tiles.map(tile => tile.height)).toEqual([0, 0, 0]);
  expect(strip.totalHeight).toBe(0);
});

test('重排已启用子集：新顺序填回原启用位置，未启用项位置不变', () => {
  // 已启用：1 / 3 / 4，占用位置 0 / 2 / 3；2 未启用占位置 1
  const items = [
    makeItem(1, 0, true),
    makeItem(2, 1, false),
    makeItem(3, 2, true),
    makeItem(4, 3, true),
  ];
  const next = applyEnabledReorder(items, [4, 1, 3]);
  // 4 / 2 / 1 / 3，即阅读页自上而下的展示顺序
  expect(next.map(item => [item.id, item.sortOrder])).toEqual([
    [4, 0],
    [2, 1],
    [1, 2],
    [3, 3],
  ]);
  // 原数组不被修改
  expect(items.map(item => item.sortOrder)).toEqual([0, 1, 2, 3]);
});

test('顺序与启用集合不一致时原样返回', () => {
  const items = [makeItem(1, 0, true), makeItem(2, 1, false)];
  // 数量不一致
  expect(applyEnabledReorder(items, [])).toEqual(items);
  expect(applyEnabledReorder(items, [1, 2])).toEqual(items);
  // 数量一致但混入未启用 id
  expect(applyEnabledReorder(items, [2])).toEqual(items);
  // 重复 id 同样视为不一致
  expect(applyEnabledReorder(items, [1, 1])).toEqual(items);
});
