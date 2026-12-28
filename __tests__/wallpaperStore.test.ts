/**
 * 壁纸公共状态单元测试
 *
 * 覆盖：读库幂等、切换启用、导入追加、删除含文件、已启用子集重排与写库失败不改快照、快照引用稳定。
 * 仓储 / 导入 / 文件删除全部用 mock 替换，不依赖原生模块。
 */

import {
  addWallpapersFromPicker,
  getWallpaperSnapshot,
  loadWallpapers,
  removeWallpaper,
  reorderEnabledWallpapers,
  subscribeWallpapers,
  toggleWallpaper,
} from '../src/services/reader/wallpaper/wallpaperStore';
import type { WallpaperItem } from '../src/types/wallpaper.types';

/** mock 前缀：供 jest.mock 工厂引用 */
const mockListWallpapers = jest.fn();
const mockSetWallpaperEnabled = jest.fn();
const mockDeleteWallpaper = jest.fn();
const mockUpdateWallpaperSortOrders = jest.fn();
const mockPickAndImportWallpapers = jest.fn();
const mockDeleteWallpaperFile = jest.fn();

// 工厂里用转发函数：模块导入阶段 mock 变量尚未赋值，不能直接引用函数本身
jest.mock('../src/db/wallpaperRepo', () => ({
  listWallpapers: () => mockListWallpapers(),
  insertWallpaper: jest.fn(),
  setWallpaperEnabled: (id: number, enabled: boolean) =>
    mockSetWallpaperEnabled(id, enabled),
  deleteWallpaper: (id: number) => mockDeleteWallpaper(id),
  updateWallpaperSortOrders: (
    orders: ReadonlyArray<{ id: number; sortOrder: number }>,
  ) => mockUpdateWallpaperSortOrders(orders),
}));

jest.mock('../src/services/reader/wallpaper/wallpaperImporter', () => ({
  pickAndImportWallpapers: () => mockPickAndImportWallpapers(),
}));

jest.mock('../src/services/reader/wallpaper/wallpaperPaths', () => ({
  deleteWallpaperFile: (fileName: string) => mockDeleteWallpaperFile(fileName),
}));

/** 构造壁纸条目 */
function makeItem(
  id: number,
  sortOrder: number,
  enabled: boolean,
  fileName = `w${id}.jpg`,
): WallpaperItem {
  return {
    id,
    fileName,
    width: 100,
    height: 200,
    sortOrder,
    enabled,
    createdAt: id,
  };
}

beforeEach(() => {
  mockListWallpapers.mockReset();
  mockSetWallpaperEnabled.mockReset();
  mockDeleteWallpaper.mockReset();
  mockUpdateWallpaperSortOrders.mockReset();
  mockPickAndImportWallpapers.mockReset();
  mockDeleteWallpaperFile.mockReset();
  mockSetWallpaperEnabled.mockResolvedValue(undefined);
  mockDeleteWallpaper.mockResolvedValue(undefined);
  mockUpdateWallpaperSortOrders.mockResolvedValue(undefined);
  mockDeleteWallpaperFile.mockResolvedValue(undefined);
});

test('壁纸状态：读库、启用切换、导入、重排、删除与快照稳定', async () => {
  // 初始快照：未读库、空列表
  expect(getWallpaperSnapshot()).toEqual({ items: [], loaded: false });

  // 订阅只在该次写入后收到通知
  const listener = jest.fn();
  const unsubscribe = subscribeWallpapers(listener);

  // 读库：1 / 3 / 4 已启用，2 未启用
  mockListWallpapers.mockResolvedValue([
    makeItem(1, 0, true, 'a.jpg'),
    makeItem(2, 1, false, 'b.jpg'),
    makeItem(3, 2, true, 'c.jpg'),
    makeItem(4, 3, true, 'd.jpg'),
  ]);
  await loadWallpapers();
  expect(mockListWallpapers).toHaveBeenCalledTimes(1);
  expect(getWallpaperSnapshot().loaded).toBe(true);
  expect(getWallpaperSnapshot().items.map(item => item.id)).toEqual([
    1, 2, 3, 4,
  ]);
  // 无变化时重复读取命中缓存，且快照引用保持稳定
  await loadWallpapers();
  expect(mockListWallpapers).toHaveBeenCalledTimes(1);
  expect(getWallpaperSnapshot()).toBe(getWallpaperSnapshot());
  const snapshotAfterLoad = getWallpaperSnapshot();
  expect(listener).toHaveBeenCalledTimes(1);

  // 切换启用：1 先关后开，快照立即更新
  await toggleWallpaper(1);
  expect(mockSetWallpaperEnabled).toHaveBeenCalledWith(1, false);
  expect(
    getWallpaperSnapshot().items.find(item => item.id === 1)?.enabled,
  ).toBe(false);
  await toggleWallpaper(1);
  expect(mockSetWallpaperEnabled).toHaveBeenLastCalledWith(1, true);
  expect(getWallpaperSnapshot()).not.toBe(snapshotAfterLoad);

  // 导入：用户取消返回 null，不改快照
  mockPickAndImportWallpapers.mockResolvedValueOnce(null);
  await expect(addWallpapersFromPicker()).resolves.toBeNull();
  // 导入 1 张成功、1 张失败：新记录追加到末尾且默认未启用
  mockPickAndImportWallpapers.mockResolvedValueOnce({
    imported: [makeItem(5, 4, false, 'e.jpg')],
    failed: 1,
  });
  await expect(addWallpapersFromPicker()).resolves.toEqual({
    imported: 1,
    failed: 1,
  });
  expect(getWallpaperSnapshot().items.map(item => item.id)).toEqual([
    1, 2, 3, 4, 5,
  ]);

  // 重排已启用子集：当前启用 1 / 3 / 4（位置 0 / 2 / 3）
  await reorderEnabledWallpapers([4, 1, 3]);
  // 新顺序填回原启用位置：4 / 2 / 1 / 3；未启用的 2 位置不变
  // 排序值归一下标：4 / 2 / 1 / 3 / 5
  expect(mockUpdateWallpaperSortOrders).toHaveBeenCalledWith([
    { id: 4, sortOrder: 0 },
    { id: 2, sortOrder: 1 },
    { id: 1, sortOrder: 2 },
    { id: 3, sortOrder: 3 },
    { id: 5, sortOrder: 4 },
  ]);
  expect(
    getWallpaperSnapshot().items.map(item => [item.id, item.sortOrder]),
  ).toEqual([
    [4, 0],
    [2, 1],
    [1, 2],
    [3, 3],
    [5, 4],
  ]);

  // 顺序未变化：不重复写库
  await reorderEnabledWallpapers([4, 1, 3]);
  expect(mockUpdateWallpaperSortOrders).toHaveBeenCalledTimes(1);

  // 写库失败：抛错且快照保持不变（写库成功后才更新快照）
  const beforeFailedReorder = getWallpaperSnapshot();
  mockUpdateWallpaperSortOrders.mockRejectedValueOnce(new Error('db down'));
  await expect(reorderEnabledWallpapers([1, 3, 4])).rejects.toThrow('db down');
  expect(getWallpaperSnapshot()).toBe(beforeFailedReorder);
  expect(
    getWallpaperSnapshot().items.map(item => [item.id, item.sortOrder]),
  ).toEqual([
    [4, 0],
    [2, 1],
    [1, 2],
    [3, 3],
    [5, 4],
  ]);

  // 删除：先删库，再删文件，最后更新快照
  await removeWallpaper(2);
  expect(mockDeleteWallpaper).toHaveBeenCalledWith(2);
  expect(mockDeleteWallpaperFile).toHaveBeenCalledWith('b.jpg');
  expect(getWallpaperSnapshot().items.map(item => item.id)).toEqual([
    4, 1, 3, 5,
  ]);

  // 取消订阅后不再收到通知
  unsubscribe();
  const callsBeforeUnsubscribe = listener.mock.calls.length;
  await toggleWallpaper(3);
  expect(listener).toHaveBeenCalledTimes(callsBeforeUnsubscribe);
});
