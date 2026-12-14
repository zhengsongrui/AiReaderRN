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

/** 重复保存时覆盖同一行 */
const UPSERT_SQL = `INSERT INTO reader_settings
  (id, background_color, background_opacity, font_size, font_color, line_height, paragraph_spacing)
  VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    background_color = excluded.background_color,
    background_opacity = excluded.background_opacity,
    font_size = excluded.font_size,
    font_color = excluded.font_color,
    line_height = excluded.line_height,
    paragraph_spacing = excluded.paragraph_spacing;`;

/**
 * 读取全局外观设置。
 *
 * @returns 没有记录时返回 null
 */
export async function loadReaderSettings(): Promise<ReaderSettings | null> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT background_color, background_opacity, font_size,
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
  await db.execute(UPSERT_SQL, [
    SETTINGS_ID,
    settings.backgroundColor,
    settings.backgroundOpacity,
    settings.fontSize,
    settings.fontColor,
    settings.lineHeight,
    settings.paragraphSpacing,
  ]);
}
