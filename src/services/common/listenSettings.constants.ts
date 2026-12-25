/**
 * 听书设置常量：默认值、取值范围与引擎清单
 *
 * - 只放静态配置，设置状态、规整工具与持久化逻辑放在 listenSettings.ts。
 * - 设置页、播放器与 TTS 引擎共用同一份默认值，避免多处各写一份导致不一致。
 */

import type {
  AudioSourceEngineId,
  ListenSettings,
  TtsEngineId,
} from '../../types/tts.types';
import {
  DEFAULT_EMOTION_BASE_URL,
  EMOTION_ALPHA_DEFAULT,
  EMOTION_MODE_DEFAULT,
  EMOTION_VECTOR_DEFAULT,
} from './emotionTtsSettings';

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
  { id: 'emotiontts', label: '语气 TTS' },
  { id: 'audiofile', label: '音频播放' },
];

/** 下载音频可用的在线合成引擎白名单：音频下载只能从这两者中选择 */
export const AUDIO_SOURCE_ENGINE_IDS: ReadonlyArray<AudioSourceEngineId> = [
  'clonetts',
  'emotiontts',
];

/** 下载引擎展示清单：从引擎清单过滤派生，标签不重复维护 */
export const DOWNLOAD_ENGINE_OPTIONS: ReadonlyArray<{
  id: AudioSourceEngineId;
  label: string;
}> = TTS_ENGINE_OPTIONS.filter(
  (option): option is { id: AudioSourceEngineId; label: string } =>
    AUDIO_SOURCE_ENGINE_IDS.includes(option.id as AudioSourceEngineId),
);

/** 默认听书设置：系统语音为默认引擎 */
export const DEFAULT_LISTEN_SETTINGS: ListenSettings = {
  engineId: 'system',
  systemSpeed: TTS_SPEED_DEFAULT,
  cloneBaseUrl: DEFAULT_CLONE_BASE_URL,
  cloneVoice: '',
  cloneSpeed: TTS_SPEED_DEFAULT,
  clonePrefetchCount: TTS_PREFETCH_DEFAULT,
  emotionBaseUrl: DEFAULT_EMOTION_BASE_URL,
  emotionVoice: '',
  emotionSpeed: TTS_SPEED_DEFAULT,
  emotionPrefetchCount: TTS_PREFETCH_DEFAULT,
  emotionAlpha: EMOTION_ALPHA_DEFAULT,
  emotionMode: EMOTION_MODE_DEFAULT,
  emotionAudioPrompt: '',
  emotionVector: [...EMOTION_VECTOR_DEFAULT],
  emotionText: '',
  downloadEngineId: 'clonetts',
};
