/**
 * 语气 TTS 设置纯函数与常量
 *
 * - 只放不依赖 React / RN / 数据库的常量与纯函数，供听书设置服务、设置仓储与设置页共用。
 * - 字段与接口对应：语气浓度 → emoAlpha，情感模式 → emotionMode，
 *   参考音频 → emoAudioPrompt，八维向量 → emoVector，文本情感 → emoText。
 */

import type { EmotionMode } from '../../types/emotionTts.types';

/** 语气 TTS 默认服务地址（云服务器，路径无 /api 前缀） */
export const DEFAULT_EMOTION_BASE_URL = 'http://live2d.zhengsongrui.life';

/** 语气浓度（接口 emoAlpha）默认值与范围：0~1，滑块步长 0.01 */
export const EMOTION_ALPHA_DEFAULT = 0.65;
export const EMOTION_ALPHA_MIN = 0;
export const EMOTION_ALPHA_MAX = 1;
export const EMOTION_ALPHA_STEP = 0.01;

/** 情感模式默认值：3 文本情感（接口默认行为） */
export const EMOTION_MODE_DEFAULT: EmotionMode = 3;

/** 八维情感向量长度与默认值：默认「平静」维度置 1 */
export const EMOTION_VECTOR_LENGTH = 8;
export const EMOTION_VECTOR_DEFAULT: ReadonlyArray<number> = [
  0, 0, 0, 0, 0, 0, 0, 1,
];

/** 把 0~1 区间外的数值夹回区间，并保留两位小数 */
function clampUnit(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const clamped = Math.min(1, Math.max(0, value));
  return Math.round(clamped * 100) / 100;
}

/** 语气浓度规整到 0~1；非法值回落默认值 */
export function clampEmotionAlpha(value: number): number {
  if (!Number.isFinite(value)) {
    return EMOTION_ALPHA_DEFAULT;
  }
  const clamped = Math.min(EMOTION_ALPHA_MAX, Math.max(EMOTION_ALPHA_MIN, value));
  return Math.round(clamped * 100) / 100;
}

/** 语气浓度 → 展示文案，如 0.65 */
export function formatEmotionAlpha(value: number): string {
  return clampEmotionAlpha(value).toFixed(2);
}

/** 情感模式规整：只接受 1 / 2 / 3，其余回落默认值 3 */
export function clampEmotionMode(value: number): EmotionMode {
  if (value === 1 || value === 2 || value === 3) {
    return value;
  }
  return EMOTION_MODE_DEFAULT;
}

/**
 * 八维情感向量规整：固定返回 8 项，缺失或非法维度补 0，各维夹在 0~1。
 * 入参不是数组时直接回落默认向量（calm = 1）。
 */
export function clampEmotionVector(value: unknown): number[] {
  if (!Array.isArray(value)) {
    return [...EMOTION_VECTOR_DEFAULT];
  }
  return Array.from({ length: EMOTION_VECTOR_LENGTH }, (_, index) => {
    const item = Number(value[index]);
    return Number.isFinite(item) ? clampUnit(item) : 0;
  });
}

/** 读库文本 → 八维向量：解析失败或非法值时回落默认向量 */
export function parseEmotionVector(raw: unknown): number[] {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return [...EMOTION_VECTOR_DEFAULT];
  }
  try {
    return clampEmotionVector(JSON.parse(raw));
  } catch {
    return [...EMOTION_VECTOR_DEFAULT];
  }
}

/** 八维向量 → 写库文本（JSON 数组字符串） */
export function formatEmotionVector(vector: number[]): string {
  return JSON.stringify(clampEmotionVector(vector));
}
