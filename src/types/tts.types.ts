/**
 * 听书 TTS 设置共用类型
 *
 * - 听书设置被数据库、公共设置服务、设置页与暂停弹窗共用，放在公共 types。
 * - 语速统一使用 10 进制档位：10 = 1.0x，12 = 1.2x，8 = 0.8x（与 CloneTTS 接口一致）。
 * - 各引擎专用类型按引擎拆分：CloneTtsVoice 在 cloneTts.types.ts，
 *   EmotionMode / EmotionTtsVoice 在 emotionTts.types.ts。
 */

import type { EmotionMode } from './emotionTts.types';

/** 当前支持的听书 TTS 引擎 id；'audiofile' 为直接播放已下载音频文件的引擎 */
export type TtsEngineId = 'system' | 'clonetts' | 'emotiontts' | 'audiofile';

/** 音频下载可用的在线合成引擎：系统语音与音频播放不能用于下载 */
export type AudioSourceEngineId = 'clonetts' | 'emotiontts';

/** 听书全局设置：单行持久化，各引擎参数直接平铺为字段 */
export type ListenSettings = {
  /** 当前听书 TTS 引擎 */
  engineId: TtsEngineId;
  /** 系统语音语速档位：10 = 1.0x */
  systemSpeed: number;
  /** CloneTTS 本地服务地址，默认 http://127.0.0.1:8883 */
  cloneBaseUrl: string;
  /** CloneTTS 音色别名（/api/voices 的 alias）；空串表示默认音色 */
  cloneVoice: string;
  /** CloneTTS 语速档位：10 = 1.0x */
  cloneSpeed: number;
  /** CloneTTS 预取后续句数：0 表示关闭预取 */
  clonePrefetchCount: number;
  /** 语气 TTS 服务地址，默认 http://live2d.zhengsongrui.life */
  emotionBaseUrl: string;
  /** 语气 TTS 音色 id（GET /voices 的 id）；空串表示默认音色 */
  emotionVoice: string;
  /** 语气 TTS 语速档位：10 = 1.0x */
  emotionSpeed: number;
  /** 语气 TTS 预取后续句数：0 表示关闭预取 */
  emotionPrefetchCount: number;
  /** 语气浓度（接口 emoAlpha）：0~1，默认 0.65 */
  emotionAlpha: number;
  /** 情感控制方式（接口 emotionMode）：1 / 2 / 3 */
  emotionMode: EmotionMode;
  /** 方式 1 的参考音频（接口 emoAudioPrompt）：音色 id 或服务端可读路径 */
  emotionAudioPrompt: string;
  /** 方式 2 的八维情感向量（接口 emoVector）：各维 0~1 */
  emotionVector: number[];
  /** 方式 3 的文本情感描述（接口 emoText）：留空由服务端自动推断 */
  emotionText: string;
  /** 音频下载使用的合成引擎：只影响之后的下载与重新生成，已下载文件不变 */
  downloadEngineId: AudioSourceEngineId;
};
