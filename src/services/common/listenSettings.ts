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
import type {
  AudioSourceEngineId,
  ListenSettings,
  TtsEngineId,
} from '../../types/tts.types';
import {
  DEFAULT_LISTEN_SETTINGS,
  TTS_PREFETCH_DEFAULT,
  TTS_PREFETCH_MAX,
  TTS_PREFETCH_MIN,
  TTS_SPEED_DEFAULT,
  TTS_SPEED_MAX,
  TTS_SPEED_MIN,
} from './listenSettings.constants';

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

/**
 * 引擎是否支持语速调节：音频播放直接播放已合成文件，语速不可调。
 * 设置页与暂停弹窗共用这一处判断，避免各写一份 engineId 比较。
 */
export function supportsTtsSpeed(engineId: TtsEngineId): boolean {
  return engineId !== 'audiofile';
}

/**
 * 读取指定引擎的语速档位；不传 engineId 时取当前引擎。
 * 各引擎语速分别持久化，这里统一字段映射，避免调用方各写一份分支。
 */
export function getEngineSpeed(
  settings: ListenSettings,
  engineId: TtsEngineId = settings.engineId,
): number {
  if (engineId === 'system') {
    return settings.systemSpeed;
  }
  if (engineId === 'clonetts') {
    return settings.cloneSpeed;
  }
  // 音频播放没有语速参数：返回默认档位，界面也不显示语速步进
  if (engineId === 'audiofile') {
    return TTS_SPEED_DEFAULT;
  }
  return settings.emotionSpeed;
}

/** 生成“修改指定引擎语速”的设置补丁，供 updateListenSettings 使用 */
export function engineSpeedPatch(
  engineId: TtsEngineId,
  speed: number,
): Partial<Omit<ListenSettings, 'engineId'>> {
  if (engineId === 'system') {
    return { systemSpeed: speed };
  }
  if (engineId === 'clonetts') {
    return { cloneSpeed: speed };
  }
  // 音频播放不可调语速：返回空补丁，调用后设置保持不变
  if (engineId === 'audiofile') {
    return {};
  }
  return { emotionSpeed: speed };
}

/**
 * 读取指定引擎的预取句数：系统语音不预取（返回 0），在线引擎各读自己的预取设置。
 * 统一在这里处理引擎字段映射，播放器只关心最终句数。
 */
export function getEnginePrefetchCount(
  settings: ListenSettings,
  engineId: TtsEngineId = settings.engineId,
): number {
  if (engineId === 'clonetts') {
    return clampTtsPrefetchCount(settings.clonePrefetchCount);
  }
  if (engineId === 'emotiontts') {
    return clampTtsPrefetchCount(settings.emotionPrefetchCount);
  }
  return 0;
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

/** 串行写库；失败只记日志，内存设置继续生效 */
function persist(next: ListenSettings): Promise<void> {
  saveTask = saveTask
    .catch(() => {})
    .then(() => saveListenSettingsRecord(next))
    .catch((error: unknown) => {
      // 写库失败时界面仍会更新，必须留日志，否则退出 App 后才发现配置丢了
      console.warn('[listenSettings] 写库失败', error);
    });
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
    .catch((error: unknown) => {
      // 读库失败保留默认值，但要留日志，避免静默回落默认配置
      console.warn('[listenSettings] 读库失败', error);
      throw error;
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

/** 切换音频下载使用的合成引擎：只影响之后的下载与重新生成 */
export function setDownloadEngine(engineId: AudioSourceEngineId): Promise<void> {
  if (state.downloadEngineId === engineId) {
    return Promise.resolve();
  }
  return updateListenSettings({ downloadEngineId: engineId });
}
