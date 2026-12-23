/**
 * 听书引擎工厂（唯一扩展点）
 *
 * - 按听书设置中的 engineId 返回对应引擎适配实例。
 * - 新增引擎时在这里增加分支，ttsClient 与业务层无需改动。
 */
import type { TtsEngineId } from '../../../../types/tts.types';
import type { TtsEngine } from '../types/ttsEngine.types';
import { createCloneTtsEngine } from './cloneTtsEngine';
import { createEmotionTtsEngine } from './emotionTtsEngine';
import { createSystemTtsEngine } from './systemTtsEngine';

/** 创建指定听书引擎实例；默认系统语音 */
export function createTtsEngine(engineId: TtsEngineId = 'system'): TtsEngine {
  if (engineId === 'clonetts') {
    return createCloneTtsEngine();
  }
  if (engineId === 'emotiontts') {
    return createEmotionTtsEngine();
  }
  return createSystemTtsEngine();
}
