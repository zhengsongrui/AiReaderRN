/**
 * 壁纸列表 Hook（设置页壁纸管理、阅读设置弹窗与阅读页共用）
 *
 * - 订阅壁纸公共状态，挂载时触发一次幂等读库。
 * - 返回当前列表快照与写操作，组件不直接接触数据库。
 */

import { useEffect, useMemo, useSyncExternalStore } from 'react';

import {
  addWallpapersFromPicker,
  getWallpaperSnapshot,
  loadWallpapers,
  removeWallpaper,
  reorderEnabledWallpapers,
  subscribeWallpapers,
  toggleWallpaper,
} from '../services/reader/wallpaper/wallpaperStore';

/** 壁纸 Hook：返回列表明细与增删改操作 */
export function useWallpapers() {
  const snapshot = useSyncExternalStore(
    subscribeWallpapers,
    getWallpaperSnapshot,
  );

  // 挂载时读库：已读过则直接命中；失败静默保留空列表，下次挂载或写操作会重试
  useEffect(() => {
    loadWallpapers().catch(() => {});
  }, []);

  // 已启用壁纸：按排序值升序，阅读页壁纸层与阅读设置弹窗排序行共用
  const enabledItems = useMemo(
    () => snapshot.items.filter(item => item.enabled),
    [snapshot.items],
  );

  return {
    /** 全部壁纸：按排序值升序 */
    items: snapshot.items,
    /** 已启用壁纸：按排序值升序，即阅读页自上而下的展示顺序 */
    enabledItems,
    /** 是否已完成首次读库 */
    loaded: snapshot.loaded,
    /** 选图并导入，用户取消返回 null */
    addFromPicker: addWallpapersFromPicker,
    /** 切换启用状态 */
    toggle: toggleWallpaper,
    /** 删除壁纸（含文件） */
    remove: removeWallpaper,
    /** 保存已启用壁纸的新顺序 */
    reorderEnabled: reorderEnabledWallpapers,
  };
}
