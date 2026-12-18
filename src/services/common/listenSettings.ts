/**
 * 听书设置公共状态（服务层）
 *
 * - 全局只保存一份听书设置：当前引擎 + 各引擎参数。
 * - 内存状态即时更新并通知订阅者；写库按顺序串行，失败静默。
 * - 设置页、暂停弹窗与 TTS 引擎适配层都从这里读写。
 */

import {
  ensureListenSettingsRecord,
  loadListenSettingsRecord,
  saveListenSettingsRecord,
} from '../../db/listenSettingsRepo';
import type { ListenSettings, TtsEngineId } from '../../types/tts.types';

/** CloneTTS 默认本地服务地址（服务跑在手机本机时可直接访问） */
export const DEFAULT_CLONE_BASE_URL = 'http://127.0.0.1:8883';

/** 语速档位范围与步长：10 = 1.0x，6 = 0.6x，16 = 1.6x */
export const TTS_SPEED_DEFAULT = 10;
export const TTS_SPEED_MIN = 6;
export const TTS_SPEED_MAX = 16;
export const TTS_SPEED_STEP = 1;

/** CloneTTS 预取句数范围：默认 2 句，0 表示关闭预取 */
export const TTS_PREFETCH_DEFAULT = 2;
export const TTS_PREFETCH_MIN = 0;
export const TTS_PREFETCH_MAX = 5;
export const TTS_PREFETCH_STEP = 1;

/** 引擎展示清单：设置页与暂停弹窗按此渲染选项，id 同时是持久化值 */
export const TTS_ENGINE_OPTIONS: ReadonlyArray<{
  id: TtsEngineId;
  label: string;
}> = [
  { id: 'system', label: '系统语音' },
  { id: 'clonetts', label: 'CloneTTS' },
];

/** 默认听书设置：系统语音为默认引擎 */
export const DEFAULT_LISTEN_SETTINGS: ListenSettings = {
  engineId: 'system',
  systemSpeed: TTS_SPEED_DEFAULT,
  cloneBaseUrl: DEFAULT_CLONE_BASE_URL,
  cloneVoice: '',
  cloneSpeed: TTS_SPEED_DEFAULT,
  clonePrefetchCount: TTS_PREFETCH_DEFAULT,
};

/** 把语速档位规整到合法范围；非法值回落默认档位 */
export function clampTtsSpeed(value: number): number {
  if (!Number.isFinite(value)) {
    return TTS_SPEED_DEFAULT;
  }
  return Math.min(TTS_SPEED_MAX, Math.max(TTS_SPEED_MIN, Math.round(value)));
}

/** 语速档位 → 展示文案，如 10 → "1.0x" */
export function formatTtsSpeed(speed: number): string {
  return `${(clampTtsSpeed(speed) / 10).toFixed(1)}x`;
}

/** 预取句数规整到合法范围；非法值回落默认值 */
export function clampTtsPrefetchCount(value: number): number {
  if (!Number.isFinite(value)) {
    return TTS_PREFETCH_DEFAULT;
  }
  return Math.min(
    TTS_PREFETCH_MAX,
    Math.max(TTS_PREFETCH_MIN, Math.round(value)),
  );
}

/** 预取句数 → 展示文案：0 显示“关闭”，其余显示“x 句” */
export function formatTtsPrefetchCount(count: number): string {
  const safe = clampTtsPrefetchCount(count);
  return safe === 0 ? '关闭' : `${safe} 句`;
}

/** 当前设置快照：字段变化时整体替换，保证订阅快照引用稳定 */
let state: ListenSettings = { ...DEFAULT_LISTEN_SETTINGS };

/** 状态订阅者集合 */
const listeners = new Set<() => void>();

/** 是否已完成首次读库 */
let loaded = false;

/** 进行中的加载任务：并发调用共用同一次读库 */
let loading: Promise<void> | null = null;

/** 写库队列：保证连续修改的顺序与内存一致 */
let saveTask: Promise<void> = Promise.resolve();

/** 通知所有订阅者 */
function emit(): void {
  listeners.forEach(listener => listener());
}

/** 串行写库；失败静默，内存设置继续生效 */
function persist(next: ListenSettings): Promise<void> {
  saveTask = saveTask
    .catch(() => {})
    .then(() => saveListenSettingsRecord(next))
    .catch(() => {});
  return saveTask;
}

/** 读取当前设置快照（引用稳定） */
export function getListenSettings(): ListenSettings {
  return state;
}

/** 订阅设置变化，返回取消订阅函数 */
export function subscribeListenSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 首次加载听书设置：幂等，失败后允许下次重试 */
export function loadListenSettings(): Promise<void> {
  if (loaded) {
    return Promise.resolve();
  }
  if (loading) {
    return loading;
  }
  loading = loadListenSettingsRecord()
    .then(stored => {
      if (stored) {
        state = { ...DEFAULT_LISTEN_SETTINGS, ...stored };
        emit();
      }
      loaded = true;
    })
    .finally(() => {
      loading = null;
    });
  return loading;
}

/** 初始化默认设置：写入默认行，已有记录不覆盖 */
export function ensureListenSettingsDefaults(): Promise<void> {
  return ensureListenSettingsRecord(DEFAULT_LISTEN_SETTINGS);
}

/** 切换当前听书引擎：立即更新内存并异步落库 */
export function setListenEngine(engineId: TtsEngineId): Promise<void> {
  if (state.engineId === engineId) {
    return Promise.resolve();
  }
  state = { ...state, engineId };
  emit();
  return persist(state);
}

/** 更新听书设置参数：合并字段后立即生效并异步落库 */
export function updateListenSettings(
  patch: Partial<Omit<ListenSettings, 'engineId'>>,
): Promise<void> {
  state = { ...state, ...patch };
  emit();
  return persist(state);
}
