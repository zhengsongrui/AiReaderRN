/**
 * 阅读背景壁纸仓储读写
 *
 * - 只做 SQL 组装与字段映射，不处理文件与默认值。
 * - 排序值 `sort_order` 只在两处变化：新增时追加到末尾、拖拽排序后整体重写。
 * - 新增返回完整记录：先取当前最大排序值再插入，避免依赖 SQL 子查询结果二次查询。
 */

import type { WallpaperItem } from '../types/wallpaper.types';
import { getDb } from './index';

/** 读取全部壁纸：按排序值升序，同值按主键兜底保持顺序稳定 */
export async function listWallpapers(): Promise<WallpaperItem[]> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT id, file_name, width, height, sort_order, enabled, created_at
     FROM wallpapers ORDER BY sort_order ASC, id ASC;`,
  );
  return result.rows.map(row => ({
    id: Number(row.id),
    fileName: String(row.file_name),
    width: Number(row.width),
    height: Number(row.height),
    sortOrder: Number(row.sort_order),
    // SQLite 无布尔类型：0 / 1 统一归一为布尔
    enabled: Number(row.enabled) === 1,
    createdAt: Number(row.created_at),
  }));
}

/**
 * 新增一条壁纸记录：排序值追加到当前末尾，默认未启用（需用户在设置页勾选启用）。
 *
 * @returns 入库后的完整记录，id 为数据库自增主键
 */
export async function insertWallpaper(input: {
  fileName: string;
  width: number;
  height: number;
}): Promise<WallpaperItem> {
  const db = await getDb();
  const createdAt = Date.now();
  // 当前最大排序值；表为空时 COALESCE 返回 -1，加一后首张壁纸排序值为 0
  const maxResult = await db.execute(
    'SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM wallpapers;',
  );
  const sortOrder = Number(maxResult.rows[0]?.max_order ?? -1) + 1;
  const result = await db.execute(
    `INSERT INTO wallpapers (file_name, width, height, sort_order, enabled, created_at)
     VALUES (?, ?, ?, ?, 0, ?);`,
    [input.fileName, input.width, input.height, sortOrder, createdAt],
  );
  return {
    id: Number(result.insertId ?? 0),
    fileName: input.fileName,
    width: input.width,
    height: input.height,
    sortOrder,
    enabled: false,
    createdAt,
  };
}

/** 切换启用状态：enabled 转 0 / 1 入库 */
export async function setWallpaperEnabled(
  id: number,
  enabled: boolean,
): Promise<void> {
  const db = await getDb();
  await db.execute('UPDATE wallpapers SET enabled = ? WHERE id = ?;', [
    enabled ? 1 : 0,
    id,
  ]);
}

/** 删除壁纸记录：文件由调用方按需清理，仓储不碰文件系统 */
export async function deleteWallpaper(id: number): Promise<void> {
  const db = await getDb();
  await db.execute('DELETE FROM wallpapers WHERE id = ?;', [id]);
}

/**
 * 批量重写排序值：整表顺序由调用方算好后一次事务写入，避免中途失败出现半排序。
 *
 * @param orders 按新顺序整理的「主键 + 排序值」列表
 */
export async function updateWallpaperSortOrders(
  orders: ReadonlyArray<{ id: number; sortOrder: number }>,
): Promise<void> {
  if (orders.length === 0) {
    return;
  }
  const db = await getDb();
  // 同一 SQL 多组参数用二维参数数组一次性提交，全部在同一事务内执行
  await db.executeBatch([
    [
      'UPDATE wallpapers SET sort_order = ? WHERE id = ?;',
      orders.map(order => [order.sortOrder, order.id]),
    ],
  ]);
}
