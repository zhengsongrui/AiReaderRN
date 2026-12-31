/**
 * AI 精校仓储
 *
 * - proofread_settings：全局单行（id 恒为 1），存服务地址 / clientId / 选中模型。
 * - proofread_models：模型列表，可自由增删改，按 id 升序即展示顺序。
 * - 只做 SQL 读写与字段映射；默认值、规整与校验由 services/proofread 负责。
 */

import type {
  ProofreadModel,
  ProofreadModelDraft,
  ProofreadSettingsRecord,
} from '../services/proofread/types/proofread.types';
import { getDb } from './index';

/** 全局设置固定主键 */
const SETTINGS_ID = 1;

/** 覆盖写精校设置（单行 UPSERT） */
const UPSERT_SETTINGS_SQL = `INSERT INTO proofread_settings
  (id, service_base_url, client_id, selected_model_id)
  VALUES (?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    service_base_url = excluded.service_base_url,
    client_id = excluded.client_id,
    selected_model_id = excluded.selected_model_id;`;

/** 初始化精校设置：仅不存在时插入，已有用户设置不被覆盖 */
const ENSURE_SETTINGS_SQL = `INSERT OR IGNORE INTO proofread_settings
  (id, service_base_url, client_id, selected_model_id)
  VALUES (?, ?, ?, ?);`;

/** 读取精校设置单行；没有记录时返回 null */
export async function loadProofreadSettings(): Promise<ProofreadSettingsRecord | null> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT service_base_url, client_id, selected_model_id
       FROM proofread_settings WHERE id = ?;`,
    [SETTINGS_ID],
  );
  const row = result.rows[0];
  if (!row) {
    return null;
  }
  return {
    serviceBaseUrl: String(row.service_base_url),
    clientId: String(row.client_id),
    selectedModelId: Number(row.selected_model_id),
  };
}

/** 保存精校设置：始终覆盖同一行 */
export async function saveProofreadSettings(
  record: ProofreadSettingsRecord,
): Promise<void> {
  const db = await getDb();
  await db.execute(UPSERT_SETTINGS_SQL, [
    SETTINGS_ID,
    record.serviceBaseUrl,
    record.clientId,
    record.selectedModelId,
  ]);
}

/** 初始化精校设置默认值：已有记录保持不变，重复执行安全 */
export async function ensureProofreadSettings(
  record: ProofreadSettingsRecord,
): Promise<void> {
  const db = await getDb();
  await db.execute(ENSURE_SETTINGS_SQL, [
    SETTINGS_ID,
    record.serviceBaseUrl,
    record.clientId,
    record.selectedModelId,
  ]);
}

/** 读取全部模型配置，按 id 升序 */
export async function listProofreadModels(): Promise<ProofreadModel[]> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT id, model_name, base_url, api_key, created_at
       FROM proofread_models ORDER BY id ASC;`,
  );
  return result.rows.map(row => ({
    id: Number(row.id),
    modelName: String(row.model_name),
    baseUrl: String(row.base_url),
    apiKey: String(row.api_key),
    createdAt: Number(row.created_at),
  }));
}

/** 新增一个模型配置，返回自增 id */
export async function insertProofreadModel(
  draft: ProofreadModelDraft,
  createdAt: number,
): Promise<number> {
  const db = await getDb();
  const result = await db.execute(
    `INSERT INTO proofread_models (model_name, base_url, api_key, created_at)
       VALUES (?, ?, ?, ?);`,
    [draft.modelName, draft.baseUrl, draft.apiKey, createdAt],
  );
  // op-sqlite 把自增主键放在 insertId 上
  return Number(result.insertId ?? 0);
}

/** 更新一个模型配置：整体覆盖三个字段 */
export async function updateProofreadModel(
  id: number,
  draft: ProofreadModelDraft,
): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE proofread_models
        SET model_name = ?, base_url = ?, api_key = ?
      WHERE id = ?;`,
    [draft.modelName, draft.baseUrl, draft.apiKey, id],
  );
}

/** 删除一个模型配置 */
export async function deleteProofreadModel(id: number): Promise<void> {
  const db = await getDb();
  await db.execute(`DELETE FROM proofread_models WHERE id = ?;`, [id]);
}
