/**
 * 壁纸仓储单元测试
 *
 * 覆盖：列表映射与排序、新增追加排序值、启用切换、删除、批量重写排序值。
 * 数据库连接用假实现替换，不依赖原生 SQLite。
 */

import {
  deleteWallpaper,
  insertWallpaper,
  listWallpapers,
  setWallpaperEnabled,
  updateWallpaperSortOrders,
} from '../src/db/wallpaperRepo';

/** 假连接上的 execute / executeBatch；mock 前缀便于 jest.mock 工厂引用 */
const mockExecute = jest.fn();
const mockExecuteBatch = jest.fn();

jest.mock('../src/db', () => ({
  getDb: jest.fn(async () => ({
    execute: mockExecute,
    executeBatch: mockExecuteBatch,
  })),
}));

beforeEach(() => {
  mockExecute.mockReset();
  mockExecuteBatch.mockReset();
  mockExecute.mockResolvedValue({ rows: [], rowsAffected: 0 });
  mockExecuteBatch.mockResolvedValue({ rowsAffected: 0 });
});

test('读取列表按排序值升序并映射字段', async () => {
  mockExecute.mockResolvedValueOnce({
    rows: [
      {
        id: 2,
        file_name: 'a.jpg',
        width: 1000,
        height: 2000,
        sort_order: 0,
        enabled: 1,
        created_at: 111,
      },
      {
        id: 5,
        file_name: 'b.png',
        width: 500,
        height: 500,
        sort_order: 1,
        enabled: 0,
        created_at: 222,
      },
    ],
  });

  await expect(listWallpapers()).resolves.toEqual([
    {
      id: 2,
      fileName: 'a.jpg',
      width: 1000,
      height: 2000,
      sortOrder: 0,
      enabled: true,
      createdAt: 111,
    },
    {
      id: 5,
      fileName: 'b.png',
      width: 500,
      height: 500,
      sortOrder: 1,
      enabled: false,
      createdAt: 222,
    },
  ]);
  // 排序由 SQL 保证，同排序值时按主键兜底
  expect(String(mockExecute.mock.calls[0][0])).toContain(
    'ORDER BY sort_order ASC, id ASC',
  );
});

test('新增壁纸排序值追加到末尾且默认未启用', async () => {
  // 当前最大排序值为 2 → 新记录排序值 3
  mockExecute.mockResolvedValueOnce({ rows: [{ max_order: 2 }] });
  mockExecute.mockResolvedValueOnce({ rows: [], insertId: 7 });

  const created = await insertWallpaper({
    fileName: 'new.png',
    width: 1080,
    height: 1920,
  });

  expect(created).toMatchObject({
    id: 7,
    fileName: 'new.png',
    width: 1080,
    height: 1920,
    sortOrder: 3,
    enabled: false,
  });
  const insertCall = mockExecute.mock.calls[1];
  expect(String(insertCall[0])).toContain('INSERT INTO wallpapers');
  expect(insertCall[1]).toEqual([
    'new.png',
    1080,
    1920,
    3,
    created.createdAt,
  ]);
});

test('空表新增时排序值为 0', async () => {
  // 表为空时 COALESCE 返回 -1，加一后首张排序值为 0
  mockExecute.mockResolvedValueOnce({ rows: [{ max_order: -1 }] });
  mockExecute.mockResolvedValueOnce({ rows: [], insertId: 1 });

  const created = await insertWallpaper({
    fileName: 'first.jpg',
    width: 10,
    height: 10,
  });
  expect(created.sortOrder).toBe(0);
  expect(mockExecute.mock.calls[1][1][3]).toBe(0);
});

test('切换启用状态写入 1 / 0', async () => {
  await setWallpaperEnabled(3, true);
  expect(mockExecute).toHaveBeenCalledWith(
    'UPDATE wallpapers SET enabled = ? WHERE id = ?;',
    [1, 3],
  );
  await setWallpaperEnabled(3, false);
  expect(mockExecute).toHaveBeenLastCalledWith(
    'UPDATE wallpapers SET enabled = ? WHERE id = ?;',
    [0, 3],
  );
});

test('删除壁纸按主键删除', async () => {
  await deleteWallpaper(5);
  expect(mockExecute).toHaveBeenCalledWith(
    'DELETE FROM wallpapers WHERE id = ?;',
    [5],
  );
});

test('批量重写排序值用二维参数一次提交', async () => {
  await updateWallpaperSortOrders([
    { id: 1, sortOrder: 2 },
    { id: 2, sortOrder: 0 },
  ]);
  expect(mockExecuteBatch).toHaveBeenCalledWith([
    [
      'UPDATE wallpapers SET sort_order = ? WHERE id = ?;',
      [
        [2, 1],
        [0, 2],
      ],
    ],
  ]);
});

test('空排序列表不触发数据库写入', async () => {
  await updateWallpaperSortOrders([]);
  expect(mockExecuteBatch).not.toHaveBeenCalled();
});
