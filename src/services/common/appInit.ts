/**
 * APP 启动初始化
 *
 * - 启动时预打开数据库，并把默认阅读设置写入全局设置表。
 * - 启动时清空播放缓存目录（下载音频在另一个目录，不受影响）。
 * - 幂等：并发 / 重复调用共用同一任务，失败后清空以便下次重试。
 */

import { getDb } from '../../db';
import { ensureReaderSettings } from '../../db/readerSettingsRepo';
import { loadProofreadConfig } from '../proofread/proofreadConfigStore';
import { DEFAULT_READER_SETTINGS } from '../reader/readerStyle.constants';
import { clearPlaybackCaches } from '../reader/tts/playbackCache';
import {
  ensureListenSettingsDefaults,
  loadListenSettings,
} from './listenSettings';

/** 进行中的初始化任务：重复调用直接复用 */
let initTask: Promise<void> | null = null;

/** 执行 APP 初始化：打开数据库后补齐默认阅读设置（已有设置不覆盖） */
export function initApp(): Promise<void> {
  if (!initTask) {
    initTask = (async () => {
      await getDb();
      await ensureReaderSettings(DEFAULT_READER_SETTINGS);
      // 听书设置默认值与预加载：设置页打开前内存已有最新配置
      await ensureListenSettingsDefaults();
      await loadListenSettings().catch(() => {});
      // AI 精校配置预热：首次启动生成并固定 clientId，精校设置页打开前已有最新配置
      await loadProofreadConfig().catch(() => {});
      // 播放缓存每次启动清空：此时还没有引擎实例，异步执行不阻塞启动
      clearPlaybackCaches().catch(() => {});
    })().catch(error => {
      // 失败不缓存：下次启动或重试仍可重新执行初始化
      initTask = null;
      // 初始化失败会让所有设置读不到默认值，必须留日志便于排查
      console.warn('[appInit] 初始化失败', error);
      throw error;
    });
  }
  return initTask;
}
