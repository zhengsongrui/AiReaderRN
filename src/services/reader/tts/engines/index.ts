/**
 * 听书引擎工厂（唯一扩展点）
 *
 * - 按听书设置中的 engineId 返回对应引擎适配实例。
 * - 新增引擎时在这里增加分支，ttsClient 与业务层无需改动。
 * - 同时向音频下载队列提供在线合成引擎配置：下载与播放共用同一份协议定义。
 */
import type {
  AudioSourceEngineId,
  TtsEngineId,
} from '../../../../types/tts.types';
import type { TtsEngine } from '../types/ttsEngine.types';
import { createAudioFileEngine } from './audioFileEngine';
import { CLONE_TTS_CONFIG, createCloneTtsEngine } from './cloneTtsEngine';
import {
  createEmotionTtsEngine,
  EMOTION_TTS_CONFIG,
} from './emotionTtsEngine';
import type { LocalAudioEngineConfig } from './localAudioEngine';
import { createSystemTtsEngine } from './systemTtsEngine';

/** 播放缓存目录名清单：由引擎配置派生，启动清理直接使用，不另写一份目录名 */
export const PLAYBACK_CACHE_DIRS: ReadonlyArray<string> = [
  CLONE_TTS_CONFIG.cacheDir,
  EMOTION_TTS_CONFIG.cacheDir,
];

/** 创建指定听书引擎实例；默认系统语音 */
export function createTtsEngine(engineId: TtsEngineId = 'system'): TtsEngine {
  if (engineId === 'clonetts') {
    return createCloneTtsEngine();
  }
  if (engineId === 'emotiontts') {
    return createEmotionTtsEngine();
  }
  if (engineId === 'audiofile') {
    return createAudioFileEngine();
  }
  return createSystemTtsEngine();
}

/**
 * 取下载引擎的合成配置：与播放缓存引擎共用同一份配置（协议、参数换算、请求构造）。
 * buildCacheKey 不用于下载，下载文件名由 audioPaths 按章节起点 + 句序号生成。
 */
export function getAudioSourceConfig(
  engineId: AudioSourceEngineId,
): LocalAudioEngineConfig {
  return engineId === 'emotiontts' ? EMOTION_TTS_CONFIG : CLONE_TTS_CONFIG;
}
