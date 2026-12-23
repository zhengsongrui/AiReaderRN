/**
 * 语气 TTS（情感合成）专用类型
 *
 * - 情感模式与音色结构只服务语气 TTS；公共听书设置仍放在 tts.types.ts。
 */

/** 语气 TTS 情感控制方式：1 参考音频情感 / 2 八维情感向量 / 3 文本情感 */
export type EmotionMode = 1 | 2 | 3;

/** 语气 TTS GET /voices 返回的音色项 */
export type EmotionTtsVoice = {
  /** 音色 id：调用接口时通过 voice 参数传入 */
  id: string;
  /** 音色展示名 */
  name: string;
};
