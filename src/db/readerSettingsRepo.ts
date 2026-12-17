/**
 * 阅读页外观设置读写
 *
 * - 全局单行：主键恒为 1，保存时直接 UPSERT 覆盖旧配置。
 * - 只做 SQL 组装，不处理默认值；没有记录时返回 null，由调用方回退默认设置。
 */

import type { ReaderSettings } from '../types/reader.types';
import { getDb } from './index';

/** 全局设置固定主键 */
const SETTINGS_ID = 1;

/** 设置表字段与占位符：保存与初始化共用，避免两处字段顺序不一致 */
const SETTINGS_COLUMNS =
  'id, background_color, background_opacity, font_size, font_weight, font_color, line_height, paragraph_spacing';
const SETTINGS_PLACEHOLDERS = '?, ?, ?, ?, ?, ?, ?, ?';

/** 重复保存时覆盖同一行 */
const UPSERT_SQL = `INSERT INTO reader_settings (${SETTINGS_COLUMNS})
  VALUES (${SETTINGS_PLACEHOLDERS})
  ON CONFLICT(id) DO UPDATE SET
    background_color = excluded.background_color,
    background_opacity = excluded.background_opacity,
    font_size = excluded.font_size,
    font_weight = excluded.font_weight,
    font_color = excluded.font_color,
    line_height = excluded.line_height,
    paragraph_spacing = excluded.paragraph_spacing;`;

/**
 * 初始化默认设置：仅在不存在设置行时插入。
 * INSERT OR IGNORE 保证已有用户设置不被覆盖，重复启动也安全。
 */
const ENSURE_SQL = `INSERT OR IGNORE INTO reader_settings (${SETTINGS_COLUMNS})
  VALUES (${SETTINGS_PLACEHOLDERS});`;

/** 按字段顺序组装一行设置参数 */
function settingsValues(settings: ReaderSettings): (string | number)[] {
  return [
    SETTINGS_ID,
    settings.backgroundColor,
    settings.backgroundOpacity,
    settings.fontSize,
    settings.fontWeight,
    settings.fontColor,
    settings.lineHeight,
    settings.paragraphSpacing,
  ];
}

/**
 * 读取全局外观设置。
 *
 * @returns 没有记录时返回 null
 */
export async function loadReaderSettings(): Promise<ReaderSettings | null> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT background_color, background_opacity, font_size, font_weight,
            font_color, line_height, paragraph_spacing
     FROM reader_settings WHERE id = ?;`,
    [SETTINGS_ID],
  );
  const row = result.rows[0];
  if (!row) {
    return null;
  }
  return {
    backgroundColor: String(row.background_color),
    backgroundOpacity: Number(row.background_opacity),
    fontSize: Number(row.font_size),
    // 字重只保留常规 / 加粗：历史数据中的 medium 等非 bold 值一律归一到常规
    fontWeight: row.font_weight === 'bold' ? 'bold' : 'normal',
    fontColor: String(row.font_color),
    lineHeight: Number(row.line_height),
    paragraphSpacing: Number(row.paragraph_spacing),
  };
}

/** 保存全局外观设置，始终覆盖同一行 */
export async function saveReaderSettings(
  settings: ReaderSettings,
): Promise<void> {
  const db = await getDb();
  await db.execute(UPSERT_SQL, settingsValues(settings));
}

/**
 * 初始化默认外观设置：设置行不存在时插入，已有设置保持不变。
 * 供 APP 启动初始化调用，重复执行安全。
 */
export async function ensureReaderSettings(
  settings: ReaderSettings,
): Promise<void> {
  const db = await getDb();
  await db.execute(ENSURE_SQL, settingsValues(settings));
}
