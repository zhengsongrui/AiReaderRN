/**
 * 听书设置仓储
 *
 * - 与 reader_settings 一致：全局单行，主键恒为 1。
 * - 显式列存当前引擎与各引擎参数；后续新增引擎参数按现有风格加列迁移。
 * - 只做 SQL 读写与字段映射，默认值由公共设置服务处理。
 */

import type { ListenSettings } from '../types/tts.types';
import {
  clampEmotionMode,
  formatEmotionVector,
  parseEmotionVector,
} from '../services/common/emotionTtsSettings';
import { getDb } from './index';

/** 全局设置固定主键 */
const SETTINGS_ID = 1;

/** 写入与初始化共用的列与占位符，避免两处字段顺序不一致；导出供迁移自愈测试对齐 */
export const SETTINGS_COLUMNS =
  'id, engine_id, system_speed, clone_base_url, clone_voice, clone_speed, clone_prefetch_count, ' +
  'emotion_base_url, emotion_voice, emotion_speed, emotion_prefetch_count, emotion_alpha, ' +
  'emotion_mode, emotion_audio_prompt, emotion_vector, emotion_text, download_engine_id';
const SETTINGS_PLACEHOLDERS =
  '?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?';

/** 重复保存时覆盖同一行 */
const UPSERT_SQL = `INSERT INTO listen_settings (${SETTINGS_COLUMNS})
  VALUES (${SETTINGS_PLACEHOLDERS})
  ON CONFLICT(id) DO UPDATE SET
    engine_id = excluded.engine_id,
    system_speed = excluded.system_speed,
    clone_base_url = excluded.clone_base_url,
    clone_voice = excluded.clone_voice,
    clone_speed = excluded.clone_speed,
    clone_prefetch_count = excluded.clone_prefetch_count,
    emotion_base_url = excluded.emotion_base_url,
    emotion_voice = excluded.emotion_voice,
    emotion_speed = excluded.emotion_speed,
    emotion_prefetch_count = excluded.emotion_prefetch_count,
    emotion_alpha = excluded.emotion_alpha,
    emotion_mode = excluded.emotion_mode,
    emotion_audio_prompt = excluded.emotion_audio_prompt,
    emotion_vector = excluded.emotion_vector,
    emotion_text = excluded.emotion_text,
    download_engine_id = excluded.download_engine_id;`;

/** 初始化默认设置：仅不存在时插入，已有用户设置不被覆盖 */
const ENSURE_SQL = `INSERT OR IGNORE INTO listen_settings (${SETTINGS_COLUMNS})
  VALUES (${SETTINGS_PLACEHOLDERS});`;

/** 按字段顺序组装一行参数；八维向量按 JSON 文本落库 */
function settingsValues(settings: ListenSettings): (string | number)[] {
  return [
    SETTINGS_ID,
    settings.engineId,
    settings.systemSpeed,
    settings.cloneBaseUrl,
    settings.cloneVoice,
    settings.cloneSpeed,
    settings.clonePrefetchCount,
    settings.emotionBaseUrl,
    settings.emotionVoice,
    settings.emotionSpeed,
    settings.emotionPrefetchCount,
    settings.emotionAlpha,
    settings.emotionMode,
    settings.emotionAudioPrompt,
    formatEmotionVector(settings.emotionVector),
    settings.emotionText,
    settings.downloadEngineId,
  ];
}

/** 引擎 id 归一：只认四种合法取值，其余回落系统语音 */
function parseEngineId(value: unknown): ListenSettings['engineId'] {
  return value === 'clonetts' ||
    value === 'emotiontts' ||
    value === 'audiofile'
    ? value
    : 'system';
}

/** 下载引擎归一：只认两种在线合成引擎，其余回落 CloneTTS */
function parseDownloadEngineId(value: unknown): ListenSettings['downloadEngineId'] {
  return value === 'emotiontts' ? 'emotiontts' : 'clonetts';
}

/** 读取听书设置；没有记录时返回 null */
export async function loadListenSettingsRecord(): Promise<ListenSettings | null> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT engine_id, system_speed, clone_base_url, clone_voice, clone_speed,
            clone_prefetch_count, emotion_base_url, emotion_voice, emotion_speed,
            emotion_prefetch_count, emotion_alpha, emotion_mode,
            emotion_audio_prompt, emotion_vector, emotion_text, download_engine_id
     FROM listen_settings WHERE id = ?;`,
    [SETTINGS_ID],
  );
  const row = result.rows[0];
  if (!row) {
    return null;
  }
  return {
    engineId: parseEngineId(row.engine_id),
    systemSpeed: Number(row.system_speed),
    cloneBaseUrl: String(row.clone_base_url),
    cloneVoice: String(row.clone_voice),
    cloneSpeed: Number(row.clone_speed),
    clonePrefetchCount: Number(row.clone_prefetch_count),
    emotionBaseUrl: String(row.emotion_base_url),
    emotionVoice: String(row.emotion_voice),
    emotionSpeed: Number(row.emotion_speed),
    emotionPrefetchCount: Number(row.emotion_prefetch_count),
    emotionAlpha: Number(row.emotion_alpha),
    emotionMode: clampEmotionMode(Number(row.emotion_mode)),
    emotionAudioPrompt: String(row.emotion_audio_prompt),
    emotionVector: parseEmotionVector(row.emotion_vector),
    emotionText: String(row.emotion_text),
    downloadEngineId: parseDownloadEngineId(row.download_engine_id),
  };
}

/** 保存听书设置：始终覆盖同一行 */
export async function saveListenSettingsRecord(
  settings: ListenSettings,
): Promise<void> {
  const db = await getDb();
  await db.execute(UPSERT_SQL, settingsValues(settings));
}

/** 初始化默认听书设置：已有记录保持不变，重复执行安全 */
export async function ensureListenSettingsRecord(
  settings: ListenSettings,
): Promise<void> {
  const db = await getDb();
  await db.execute(ENSURE_SQL, settingsValues(settings));
}
