/**
 * 设置页 · TTS 音色列表解析
 *
 * - 把 /api/voices、/voices 的原始响应过滤并映射为各引擎的音色类型。
 * - 纯函数，供设置页音色加载 Hook 与表单复用，便于单独测试。
 */

import type { CloneTtsVoice } from '../../types/cloneTts.types';
import type { EmotionTtsVoice } from '../../types/emotionTts.types';

/** 解析 CloneTTS /api/voices 返回：过滤非法项并映射为统一结构 */
export function parseCloneTtsVoices(data: unknown): CloneTtsVoice[] {
  if (!Array.isArray(data)) {
    return [];
  }
  return data
    .filter(
      (item): item is Record<string, unknown> =>
        !!item &&
        typeof item === 'object' &&
        typeof (item as { alias?: unknown }).alias === 'string',
    )
    .map(item => ({
      id: String(item.id ?? ''),
      name: String(item.name ?? item.alias),
      alias: String(item.alias),
      numSteps: Number(item.numSteps) || 0,
    }));
}

/** 解析语气 TTS GET /voices 返回：过滤非法项并映射为统一结构 */
export function parseEmotionTtsVoices(data: unknown): EmotionTtsVoice[] {
  if (!Array.isArray(data)) {
    return [];
  }
  return data
    .filter(
      (item): item is Record<string, unknown> =>
        !!item &&
        typeof item === 'object' &&
        typeof (item as { id?: unknown }).id === 'string',
    )
    .map(item => ({
      id: String(item.id),
      name: String(item.name ?? item.id),
    }));
}
