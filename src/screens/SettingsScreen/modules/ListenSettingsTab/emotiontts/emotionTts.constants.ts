/**
 * 语气 TTS 表单展示常量
 *
 * - 只放表单展示与滑块配置常量；设置默认值与范围放在 services/common/emotionTtsSettings.ts。
 */

import type { EmotionMode } from '../../../../../types/emotionTts.types';

/** 八维向量单次滑块步长 */
export const VECTOR_STEP = 0.01;

/** 情感模式选项：id 与接口 emotionMode 取值一一对应 */
export const EMOTION_MODE_OPTIONS: ReadonlyArray<{
  id: EmotionMode;
  label: string;
}> = [
  { id: 1, label: '参考音频情感' },
  { id: 2, label: '八维情感向量' },
  { id: 3, label: '文本情感' },
];

/** 八维情感向量维度标签：顺序与接口 emoVector 一致，只用中文展示 */
export const EMOTION_VECTOR_LABELS: ReadonlyArray<string> = [
  '喜',
  '怒',
  '哀',
  '惧',
  '厌',
  '郁',
  '惊',
  '静',
];
