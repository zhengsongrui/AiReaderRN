/**
 * CloneTTS 引擎适配层（薄配置）
 *
 * - 协议：GET {baseUrl}/api/tts?text=&speed=[&voice=] 返回整段 wav。
 * - 下载落盘、缓存命中、预取去重、下一句预加载、暂停/恢复/停止与缓存清理
 *   全部复用共享内核 localAudioEngine，这里只提供缓存键与请求构造。
 */
import type { ListenSettings } from '../../../../types/tts.types';
import { clampTtsSpeed } from '../../../common/listenSettings';
import type { LocalAudioRequest } from '../audioFetch';
import type { TtsEngine } from '../types/ttsEngine.types';
import {
  createLocalAudioEngine,
  type LocalAudioEngineConfig,
} from './localAudioEngine';

/** 缓存键：包含全部影响合成结果的配置与文本 */
function buildCacheKey(settings: ListenSettings, text: string): string {
  return [
    settings.cloneBaseUrl.replace(/\/+$/, ''),
    settings.cloneVoice.trim(),
    clampTtsSpeed(settings.cloneSpeed),
    text,
  ].join('|');
}

/** 合成请求：GET 查询串；默认音色不传 voice 参数 */
function buildRequest(
  settings: ListenSettings,
  text: string,
): LocalAudioRequest {
  const baseUrl = settings.cloneBaseUrl.replace(/\/+$/, '');
  const speed = clampTtsSpeed(settings.cloneSpeed);
  const voice = settings.cloneVoice.trim();
  const query = `text=${encodeURIComponent(text)}&speed=${speed}${
    voice ? `&voice=${encodeURIComponent(voice)}` : ''
  }`;
  return { method: 'GET', url: `${baseUrl}/api/tts?${query}` };
}

/**
 * CloneTTS 引擎配置：播放缓存引擎与音频下载队列共用这一份协议定义。
 * buildCacheKey 只用于播放缓存；下载文件名由 audioPaths 按章节 + 句序生成。
 */
export const CLONE_TTS_CONFIG: LocalAudioEngineConfig = {
  cacheDir: 'tts',
  extension: '.wav',
  serviceName: 'CloneTTS',
  buildCacheKey,
  buildRequest,
};

/** 创建 CloneTTS 引擎实例；实例由 ttsClient 缓存，不重复创建 */
export function createCloneTtsEngine(): TtsEngine {
  return createLocalAudioEngine(CLONE_TTS_CONFIG);
}
