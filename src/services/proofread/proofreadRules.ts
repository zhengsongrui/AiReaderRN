/**
 * AI 精校 · 纯规则与校验
 *
 * - 服务地址 / 请求地址的规整与校验、模型草稿校验、clientId 生成与校验。
 * - 纯字符串与纯计算，不依赖 React 与数据库，便于单测。
 */

import { CLIENT_ID_PREFIX } from './proofread.constants';
import type { ProofreadModelDraft } from './types/proofread.types';

/** 服务端对 clientId 的限制：仅 [A-Za-z0-9_-]，最长 64 */
const CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/** URL 必须以 http:// 或 https:// 开头（与服务端校验同口径） */
const HTTP_URL_PATTERN = /^https?:\/\/\S+$/i;

/** 模型名称长度上限：只挡住明显异常的输入，与服务端口径无关 */
const MODEL_NAME_MAX_LENGTH = 128;

/**
 * 规整服务地址：去首尾空白、去末尾多余斜杠，并校验 http(s) 协议。
 * @returns 合法时返回规整后的地址；非法返回 null
 */
export function normalizeServiceBaseUrl(raw: string): string | null {
  const trimmed = raw.trim().replace(/\/+$/, '');
  return HTTP_URL_PATTERN.test(trimmed) ? trimmed : null;
}

/**
 * 规整 AI 请求地址（X-AI-Base-URL）：与服务地址同一套口径。
 * @returns 合法时返回规整后的地址；非法返回 null
 */
export function normalizeAiBaseUrl(raw: string): string | null {
  return normalizeServiceBaseUrl(raw);
}

/** 模型草稿规整：三个字段去首尾空白，请求地址去掉末尾斜杠；KEY 允许为空串 */
export function normalizeModelDraft(
  draft: ProofreadModelDraft,
): ProofreadModelDraft {
  return {
    modelName: draft.modelName.trim(),
    baseUrl: draft.baseUrl.trim().replace(/\/+$/, ''),
    apiKey: draft.apiKey.trim(),
  };
}

/**
 * 校验模型草稿。
 * @returns 通过返回 null；否则返回可直接展示给用户的错误文案
 */
export function validateModelDraft(
  draft: ProofreadModelDraft,
): string | null {
  const normalized = normalizeModelDraft(draft);
  if (normalized.modelName.length === 0) {
    return '请填写模型名称';
  }
  if (normalized.modelName.length > MODEL_NAME_MAX_LENGTH) {
    return '模型名称过长';
  }
  if (normalized.baseUrl.length === 0) {
    return '请填写请求地址';
  }
  if (!HTTP_URL_PATTERN.test(normalized.baseUrl)) {
    return '请求地址需以 http:// 或 https:// 开头';
  }
  return null;
}

/** clientId 是否合法（与服务端同口径） */
export function isValidClientId(value: string): boolean {
  return CLIENT_ID_PATTERN.test(value);
}

/**
 * 生成客户端固定 ID：`pr_` + 时间戳 + 随机串，字符集限定 [a-z0-9_]，长度远小于 64。
 *
 * 只在首次使用时生成一次并落库，之后固定不变：
 * 服务端按 clientId 索引结果文件，换掉就查不到历史精校结果。
 * @param now 时间戳（毫秒），单测可注入
 * @param random 随机源（0~1），单测可注入
 */
export function generateClientId(
  now: number = Date.now(),
  random: number = Math.random(),
): string {
  const timePart = Math.floor(now).toString(36);
  // 随机串取 base36 整数部分并补足长度，保证生成的 id 长度稳定
  const randomPart = Math.floor(random * 0xffffffff)
    .toString(36)
    .padStart(7, '0');
  return `${CLIENT_ID_PREFIX}${timePart}${randomPart}`.slice(0, 64);
}
