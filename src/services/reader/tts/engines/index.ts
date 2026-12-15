/**
 * 听书引擎注册表（唯一扩展点）
 *
 * 新增引擎 = 在 engines/ 下新增一个适配文件 + 在 TTS_ENGINES 加一行；
 * TtsEngineId 类型从清单自动推导，漏注册会在编译期报错。
 */
import type { TtsEngine } from '../types/ttsEngine.types';
import { createSystemTtsEngine } from './systemTtsEngine';

/** 引擎清单：id 是持久化值，label 是设置页展示名（本轮不渲染） */
export const TTS_ENGINES = [
  {
    id: 'system',
    label: '系统语音（离线）',
    create: createSystemTtsEngine,
  },
  // 接入 IndexTTS 时新增 engines/indexttsEngine.ts，并在这里加一行：
  // { id: 'indextts', label: 'IndexTTS（本地服务）', create: createIndexTtsEngine },
];

/** 引擎 id 联合类型：由 TTS_ENGINES 自动推导，加一行即可扩展 */
export type TtsEngineId = (typeof TTS_ENGINES)[number]['id'];

/** 判断一个字符串是否为已注册的引擎 id，用于持久化值兜底 */
export function isTtsEngineId(value: string): value is TtsEngineId {
  return TTS_ENGINES.some(entry => entry.id === value);
}

/** 按 id 创建引擎实例；调用方（ttsClient）负责缓存与释放 */
export function createTtsEngine(id: TtsEngineId): TtsEngine {
  const entry = TTS_ENGINES.find(item => item.id === id) ?? TTS_ENGINES[0];
  return entry.create();
}
