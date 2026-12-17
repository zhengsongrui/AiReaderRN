/**
 * 听书引擎工厂（唯一扩展点）
 *
 * - 目前只有系统语音一个实现，直接返回对应适配实例。
 * - 新增引擎时在这里按需要返回对应适配实例，ttsClient 与业务层无需改动。
 */
import type { TtsEngine } from '../types/ttsEngine.types';
import { createSystemTtsEngine } from './systemTtsEngine';

/** 创建当前听书引擎实例：当前固定为系统语音（离线） */
export function createTtsEngine(): TtsEngine {
  return createSystemTtsEngine();
}
