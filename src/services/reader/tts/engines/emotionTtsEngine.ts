/**
 * 语气 TTS（情感合成）引擎适配层（薄配置）
 *
 * - 协议：POST {baseUrl}/emotion-tts，JSON 请求体，返回整段音频（固定请求 mp3）。
 * - 参数对照见 docs/语气TTS接口文档.md：
 *   语速档位 10 = 1.0x → speed 传浮点倍率；语气浓度 → emoAlpha；
 *   情感模式三种互斥，只下发当前模式对应的字段（emoAudioPrompt / emoVector / emoText）。
 * - 下载落盘、缓存命中、预取去重、下一句预加载、暂停/恢复/停止与缓存清理
 *   全部复用共享内核 localAudioEngine。
 */
import type { ListenSettings } from '../../../../types/tts.types';
import {
  clampEmotionAlpha,
  clampEmotionMode,
  clampEmotionVector,
} from '../../../common/emotionTtsSettings';
import { clampTtsSpeed } from '../../../common/listenSettings';
import type { LocalAudioRequest } from '../audioFetch';
import type { TtsEngine } from '../types/ttsEngine.types';
import {
  createLocalAudioEngine,
  type LocalAudioEngineConfig,
} from './localAudioEngine';

/** 请求的音频格式：原生 MediaPlayer 可直接播 mp3，体积也小于 wav */
const EMOTION_FORMAT = 'mp3';

/** 缓存目录与扩展名：与 CloneTTS 分开存放，避免清理时互相误删 */
const EMOTION_CACHE_DIR = 'tts-emotion';
const EMOTION_EXTENSION = '.mp3';

/** 规整后的基础地址：去掉末尾斜杠，路径无 /api 前缀 */
function baseUrlOf(settings: ListenSettings): string {
  return settings.emotionBaseUrl.replace(/\/+$/, '');
}

/** 语速档位 → 接口倍率（10 → 1.0），保留两位小数避免浮点尾差 */
function speedMultiplierOf(settings: ListenSettings): number {
  return Number((clampTtsSpeed(settings.emotionSpeed) / 10).toFixed(2));
}

/**
 * 当前情感模式对应的子字段：三种模式互斥，只返回该模式需要的一个。
 * 值为空串时返回空对象（不传字段，由服务端按默认行为处理）。
 */
function emotionModeFieldOf(settings: ListenSettings): Record<string, unknown> {
  const mode = clampEmotionMode(settings.emotionMode);
  if (mode === 1) {
    const prompt = settings.emotionAudioPrompt.trim();
    return prompt ? { emoAudioPrompt: prompt } : {};
  }
  if (mode === 2) {
    return { emoVector: clampEmotionVector(settings.emotionVector) };
  }
  const emoText = settings.emotionText.trim();
  return emoText ? { emoText } : {};
}

/** 构造 POST /emotion-tts 的 JSON 请求体（导出供单元测试断言） */
export function buildEmotionRequestPayload(
  settings: ListenSettings,
  text: string,
): Record<string, unknown> {
  const voice = settings.emotionVoice.trim();
  return {
    text,
    // 默认音色传空串时不下发 voice，由服务端默认音色兜底
    ...(voice ? { voice } : {}),
    speed: speedMultiplierOf(settings),
    emotionMode: clampEmotionMode(settings.emotionMode),
    emoAlpha: clampEmotionAlpha(settings.emotionAlpha),
    format: EMOTION_FORMAT,
    ...emotionModeFieldOf(settings),
  };
}

/**
 * 缓存键：覆盖全部影响合成结果的参数与文本；
 * 切情感模式或改动任一子参数都会得到不同的缓存文件，避免误用旧音频。
 */
function buildCacheKey(settings: ListenSettings, text: string): string {
  return [
    baseUrlOf(settings),
    settings.emotionVoice.trim(),
    speedMultiplierOf(settings),
    clampEmotionMode(settings.emotionMode),
    clampEmotionAlpha(settings.emotionAlpha),
    JSON.stringify(emotionModeFieldOf(settings)),
    text,
  ].join('|');
}

/** 合成请求：POST JSON 到 /emotion-tts */
function buildRequest(
  settings: ListenSettings,
  text: string,
): LocalAudioRequest {
  return {
    method: 'POST',
    url: `${baseUrlOf(settings)}/emotion-tts`,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildEmotionRequestPayload(settings, text)),
  };
}

/**
 * 语气 TTS 引擎配置：播放缓存引擎与音频下载队列共用这一份协议定义。
 * buildCacheKey 只用于播放缓存；下载文件名由 audioPaths 按章节 + 句序生成。
 */
export const EMOTION_TTS_CONFIG: LocalAudioEngineConfig = {
  cacheDir: EMOTION_CACHE_DIR,
  extension: EMOTION_EXTENSION,
  serviceName: '语气 TTS',
  buildCacheKey,
  buildRequest,
};

/** 创建语气 TTS 引擎实例；实例由 ttsClient 缓存，不重复创建 */
export function createEmotionTtsEngine(): TtsEngine {
  return createLocalAudioEngine(EMOTION_TTS_CONFIG);
}
