/**
 * AI 精校配置公共状态（服务层）
 *
 * - 全局只保存一份精校配置：服务地址 + clientId + 模型列表 + 选中模型。
 * - 设置页「精校设置」tab 与 AI 精校页共用这一份状态。
 * - 与 listenSettings / wallpaperStore 同风格：模块单例 + 订阅 + 不可变快照。
 * - 写操作一律「写库成功后再更新快照」；快照未变化时返回同一引用。
 */

import {
  deleteProofreadModel,
  ensureProofreadSettings,
  insertProofreadModel,
  listProofreadModels,
  loadProofreadSettings,
  saveProofreadSettings,
  updateProofreadModel as updateProofreadModelRow,
} from '../../db/proofreadRepo';
import { DEFAULT_PROOFREAD_SERVICE_URL } from './proofread.constants';
import {
  generateClientId,
  isValidClientId,
  normalizeModelDraft,
  normalizeServiceBaseUrl,
  validateModelDraft,
} from './proofreadRules';
import type {
  ProofreadConfigState,
  ProofreadModel,
  ProofreadModelDraft,
  ProofreadSettingsRecord,
} from './types/proofread.types';

/** 初始快照：未读库、默认服务地址、空模型列表 */
const INITIAL_SNAPSHOT: ProofreadConfigState = {
  loaded: false,
  serviceBaseUrl: DEFAULT_PROOFREAD_SERVICE_URL,
  clientId: '',
  models: [],
  selectedModelId: 0,
};

/** 当前快照：只在数据变化时替换 */
let snapshot: ProofreadConfigState = INITIAL_SNAPSHOT;
/** 首次读库任务：并发调用共用同一个 Promise，失败后清空以便重试 */
let loadTask: Promise<void> | null = null;
/** 订阅者集合 */
const listeners = new Set<() => void>();

/** 替换快照并通知全部订阅者 */
function emit(next: ProofreadConfigState): void {
  snapshot = next;
  listeners.forEach(listener => listener());
}

/** 订阅精校配置快照变化，返回取消订阅函数 */
export function subscribeProofreadConfig(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 读取当前快照：没有变化时保持同一引用 */
export function getProofreadConfigSnapshot(): ProofreadConfigState {
  return snapshot;
}

/**
 * 首次读库：补齐默认设置行 → 读取设置 → 补 clientId → 读取模型列表。
 *
 * - clientId 只在首次（为空或非法）时生成一次，之后固定不变：
 *   服务端按 clientId 索引结果文件，换掉就查不到历史结果。
 * - 选中模型若已不存在则归零。
 * - 失败清空任务，允许下次重试（不缓存失败结果）。
 */
export function loadProofreadConfig(): Promise<void> {
  if (!loadTask) {
    loadTask = (async () => {
      // 单行设置缺失时按默认值建行；已有用户设置不会被覆盖
      await ensureProofreadSettings({
        serviceBaseUrl: DEFAULT_PROOFREAD_SERVICE_URL,
        clientId: '',
        selectedModelId: 0,
      });

      const record = await loadProofreadSettings();
      const serviceBaseUrl =
        normalizeServiceBaseUrl(record?.serviceBaseUrl ?? '') ??
        DEFAULT_PROOFREAD_SERVICE_URL;

      const storedClientId = record?.clientId ?? '';
      const clientId = isValidClientId(storedClientId)
        ? storedClientId
        : generateClientId();

      const models = await listProofreadModels();
      const storedSelected = record?.selectedModelId ?? 0;
      const selectedModelId = models.some(model => model.id === storedSelected)
        ? storedSelected
        : 0;

      // 首次生成 clientId 或选中项失效时把修正结果写回，避免每次启动重复计算
      if (clientId !== storedClientId || selectedModelId !== storedSelected) {
        await saveProofreadSettings({
          serviceBaseUrl,
          clientId,
          selectedModelId,
        });
      }

      emit({ loaded: true, serviceBaseUrl, clientId, models, selectedModelId });
    })().catch(error => {
      loadTask = null;
      throw error;
    });
  }
  return loadTask;
}

/** 写操作前的兜底：保证配置已在内存（读库失败直接抛出，避免写入不完整数据） */
async function ensureLoaded(): Promise<void> {
  if (!snapshot.loaded) {
    await loadProofreadConfig();
  }
}

/** 用当前快照组装数据库记录，可局部覆盖 */
function currentRecord(
  overrides: Partial<ProofreadSettingsRecord> = {},
): ProofreadSettingsRecord {
  return {
    serviceBaseUrl: snapshot.serviceBaseUrl,
    clientId: snapshot.clientId,
    selectedModelId: snapshot.selectedModelId,
    ...overrides,
  };
}

/**
 * 保存精校服务地址：先规整校验，写库成功后再更新快照。
 * @throws Error 地址非法时抛出可直接展示的错误文案
 */
export async function setProofreadServiceBaseUrl(raw: string): Promise<void> {
  const normalized = normalizeServiceBaseUrl(raw);
  if (!normalized) {
    throw new Error('服务地址需以 http:// 或 https:// 开头');
  }
  await ensureLoaded();
  if (normalized === snapshot.serviceBaseUrl) {
    return;
  }
  await saveProofreadSettings(currentRecord({ serviceBaseUrl: normalized }));
  emit({ ...snapshot, serviceBaseUrl: normalized });
}

/** 新增模型配置：校验 → 入库 → 重新读列表 → 更新快照，返回新增的模型 */
export async function addProofreadModel(
  raw: ProofreadModelDraft,
): Promise<ProofreadModel> {
  const error = validateModelDraft(raw);
  if (error) {
    throw new Error(error);
  }
  await ensureLoaded();
  await insertProofreadModel(normalizeModelDraft(raw), Date.now());
  const models = await listProofreadModels();
  emit({ ...snapshot, models });
  // 列表按 id 升序，末项即刚新增的模型
  const created = models[models.length - 1];
  if (!created) {
    throw new Error('添加模型失败，请稍后重试');
  }
  return created;
}

/** 编辑模型配置：校验 → 入库 → 重新读列表 → 更新快照 */
export async function editProofreadModel(
  id: number,
  raw: ProofreadModelDraft,
): Promise<void> {
  const error = validateModelDraft(raw);
  if (error) {
    throw new Error(error);
  }
  await ensureLoaded();
  await updateProofreadModelRow(id, normalizeModelDraft(raw));
  const models = await listProofreadModels();
  emit({ ...snapshot, models });
}

/** 删除模型配置：删除的正是选中模型时把选中项归零并落库 */
export async function removeProofreadModel(id: number): Promise<void> {
  await ensureLoaded();
  await deleteProofreadModel(id);
  const models = await listProofreadModels();
  const selectedModelId =
    snapshot.selectedModelId === id ? 0 : snapshot.selectedModelId;
  if (selectedModelId !== snapshot.selectedModelId) {
    await saveProofreadSettings(currentRecord({ selectedModelId }));
  }
  emit({ ...snapshot, models, selectedModelId });
}

/** 选中模型：写库成功后再更新快照 */
export async function selectProofreadModel(id: number): Promise<void> {
  await ensureLoaded();
  if (id === snapshot.selectedModelId) {
    return;
  }
  await saveProofreadSettings(currentRecord({ selectedModelId: id }));
  emit({ ...snapshot, selectedModelId: id });
}

/** 按 id 取当前快照里的模型；不存在时返回 null */
export function findProofreadModel(id: number): ProofreadModel | null {
  return snapshot.models.find(model => model.id === id) ?? null;
}
