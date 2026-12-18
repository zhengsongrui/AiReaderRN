/**
 * 听书设置 Hook（设置页与阅读页暂停弹窗共用）
 *
 * - 订阅公共听书设置状态，挂载时触发一次幂等读库。
 * - 返回当前设置快照与写操作，组件不直接接触数据库。
 */

import { useEffect, useSyncExternalStore } from 'react';

import {
  getListenSettings,
  loadListenSettings,
  setListenEngine,
  subscribeListenSettings,
  updateListenSettings,
} from '../services/common/listenSettings';

/** 听书设置 Hook：返回当前设置与引擎/参数修改方法 */
export function useListenSettings() {
  const settings = useSyncExternalStore(
    subscribeListenSettings,
    getListenSettings,
  );

  // 挂载时读库：appInit 已加载则直接命中；失败静默保留默认值
  useEffect(() => {
    loadListenSettings().catch(() => {});
  }, []);

  return { settings, setEngine: setListenEngine, updateSettings: updateListenSettings };
}
