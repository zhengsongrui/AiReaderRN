/**
 * 壁纸公共状态（服务层）
 *
 * - 全局只保存一份壁纸列表：设置页壁纸管理、阅读设置弹窗与阅读页壁纸展示共用。
 * - 内存快照即时更新并通知订阅者；写库失败时回滚快照，保证界面与库一致。
 * - 与 listenSettings / bookParseStore 同风格：模块单例 + 订阅 + 不可变快照。
 */

import {
  deleteWallpaper,
  listWallpapers,
  setWallpaperEnabled,
  updateWallpaperSortOrders,
} from '../../../db/wallpaperRepo';
import type { WallpaperItem } from '../../../types/wallpaper.types';
import { pickAndImportWallpapers } from './wallpaperImporter';
import { applyEnabledReorder } from './wallpaperRules';
import { deleteWallpaperFile } from './wallpaperPaths';

/** 壁纸状态快照：快照未变化时必须是同一引用，供 useSyncExternalStore 判等 */
export type WallpaperSnapshot = {
  /** 全部壁纸：按 sortOrder 升序 */
  items: WallpaperItem[];
  /** 是否已完成首次读库 */
  loaded: boolean;
};

/** 初始快照：未读库、空列表 */
const INITIAL_SNAPSHOT: WallpaperSnapshot = { items: [], loaded: false };

/** 当前快照：只在数据变化时替换 */
let snapshot: WallpaperSnapshot = INITIAL_SNAPSHOT;
/** 首次读库任务：并发调用共用同一个 Promise，失败后清空以便重试 */
let loadTask: Promise<void> | null = null;
/** 订阅者集合 */
const listeners = new Set<() => void>();

/** 替换快照并通知全部订阅者 */
function emit(next: WallpaperSnapshot): void {
  snapshot = next;
  listeners.forEach(listener => listener());
}

/** 订阅壁纸快照变化，返回取消订阅函数 */
export function subscribeWallpapers(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 读取当前快照：没有变化时保持同一引用 */
export function getWallpaperSnapshot(): WallpaperSnapshot {
  return snapshot;
}

/** 首次读库：成功保留任务（后续调用直接命中），失败清空任务以便下次重试 */
export function loadWallpapers(): Promise<void> {
  if (!loadTask) {
    loadTask = listWallpapers()
      .then(items => {
        emit({ items, loaded: true });
      })
      .catch(error => {
        loadTask = null;
        throw error;
      });
  }
  return loadTask;
}

/** 读库兜底：写操作前保证列表已是库内最新数据，读失败沿用当前快照不阻塞操作 */
async function ensureLoaded(): Promise<WallpaperItem[]> {
  if (!snapshot.loaded) {
    await loadWallpapers().catch(() => {});
  }
  return snapshot.items;
}

/**
 * 弹出系统图片选择器并导入所选壁纸，新壁纸追加到列表末尾（默认未启用）。
 *
 * @returns 用户取消返回 null；否则返回成功张数与失败张数
 */
export async function addWallpapersFromPicker(): Promise<{
  imported: number;
  failed: number;
} | null> {
  // 先确保已有列表是最新，导入完成后直接拼接即可
  const before = await ensureLoaded();
  const result = await pickAndImportWallpapers();
  if (!result) {
    return null;
  }
  if (result.imported.length > 0) {
    emit({ items: [...before, ...result.imported], loaded: true });
  }
  return { imported: result.imported.length, failed: result.failed };
}

/** 切换某张壁纸的启用状态：写库成功后更新快照 */
export async function toggleWallpaper(id: number): Promise<void> {
  const target = snapshot.items.find(item => item.id === id);
  if (!target) {
    return;
  }
  const enabled = !target.enabled;
  await setWallpaperEnabled(id, enabled);
  emit({
    items: snapshot.items.map(item =>
      item.id === id ? { ...item, enabled } : item,
    ),
    loaded: snapshot.loaded,
  });
}

/** 删除壁纸：先删库再更新快照，最后清理私有目录文件（文件清理失败只留孤儿文件） */
export async function removeWallpaper(id: number): Promise<void> {
  const target = snapshot.items.find(item => item.id === id);
  await deleteWallpaper(id);
  emit({
    items: snapshot.items.filter(item => item.id !== id),
    loaded: snapshot.loaded,
  });
  if (target) {
    await deleteWallpaperFile(target.fileName).catch(() => {});
  }
}

/**
 * 保存阅读设置弹窗拖拽后的已启用壁纸顺序。
 *
 * - 只重排已启用子集（规则见 wallpaperRules.applyEnabledReorder）。
 * - 写库成功后再更新快照：与启用 / 删除同一套路，写库失败只抛错、快照保持原状。
 */
export async function reorderEnabledWallpapers(
  orderedEnabledIds: ReadonlyArray<number>,
): Promise<void> {
  const currentEnabledIds = snapshot.items
    .filter(item => item.enabled)
    .map(item => item.id);
  // 顺序未变化：无需写库
  if (currentEnabledIds.join() === orderedEnabledIds.join()) {
    return;
  }
  const nextItems = applyEnabledReorder(snapshot.items, orderedEnabledIds);
  await updateWallpaperSortOrders(
    nextItems.map(item => ({ id: item.id, sortOrder: item.sortOrder })),
  );
  emit({ items: nextItems, loaded: snapshot.loaded });
}
