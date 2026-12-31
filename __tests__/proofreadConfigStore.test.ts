/**
 * AI 精校配置公共状态单元测试
 *
 * 覆盖：读库幂等与 clientId 自动生成、服务地址保存与校验、模型增删改选、
 * 写库失败不改快照、快照引用稳定。
 * 仓储全部用 mock 替换，不依赖原生数据库。
 */

import {
  addProofreadModel,
  editProofreadModel,
  getProofreadConfigSnapshot,
  loadProofreadConfig,
  removeProofreadModel,
  selectProofreadModel,
  setProofreadServiceBaseUrl,
} from '../src/services/proofread/proofreadConfigStore';
import type {
  ProofreadModel,
  ProofreadSettingsRecord,
} from '../src/services/proofread/types/proofread.types';

/** mock 前缀：供 jest.mock 工厂引用 */
const mockLoadSettings = jest.fn();
const mockSaveSettings = jest.fn();
const mockEnsureSettings = jest.fn();
const mockListModels = jest.fn();
const mockInsertModel = jest.fn();
const mockUpdateModel = jest.fn();
const mockDeleteModel = jest.fn();

// 工厂里用转发函数：模块导入阶段 mock 变量尚未赋值，不能直接引用函数本身
jest.mock('../src/db/proofreadRepo', () => ({
  loadProofreadSettings: () => mockLoadSettings(),
  saveProofreadSettings: (record: ProofreadSettingsRecord) =>
    mockSaveSettings(record),
  ensureProofreadSettings: (record: ProofreadSettingsRecord) =>
    mockEnsureSettings(record),
  listProofreadModels: () => mockListModels(),
  insertProofreadModel: (draft: unknown, createdAt: number) =>
    mockInsertModel(draft, createdAt),
  updateProofreadModel: (id: number, draft: unknown) =>
    mockUpdateModel(id, draft),
  deleteProofreadModel: (id: number) => mockDeleteModel(id),
}));

/** 内存库：模拟 models 表，insert / delete 后 listModels 返回最新内容 */
let models: ProofreadModel[] = [];
let nextId = 1;
/** 最近一次写库的 settings 记录 */
let savedRecord: ProofreadSettingsRecord | null = null;

beforeEach(() => {
  mockLoadSettings.mockReset();
  mockSaveSettings.mockReset();
  mockEnsureSettings.mockReset();
  mockListModels.mockReset();
  mockInsertModel.mockReset();
  mockUpdateModel.mockReset();
  mockDeleteModel.mockReset();

  models = [];
  nextId = 1;
  savedRecord = null;

  mockEnsureSettings.mockResolvedValue(undefined);
  mockLoadSettings.mockResolvedValue({
    serviceBaseUrl: 'http://127.0.0.1:8999',
    clientId: '',
    selectedModelId: 0,
  });
  mockSaveSettings.mockImplementation(async (record: ProofreadSettingsRecord) => {
    savedRecord = record;
  });
  mockListModels.mockImplementation(async () => models.map(m => ({ ...m })));
  mockInsertModel.mockImplementation(
    async (draft: { modelName: string; baseUrl: string; apiKey: string }) => {
      const id = nextId;
      nextId += 1;
      models = [...models, { id, createdAt: 1, ...draft }];
      return id;
    },
  );
  mockUpdateModel.mockImplementation(
    async (
      id: number,
      draft: { modelName: string; baseUrl: string; apiKey: string },
    ) => {
      models = models.map(m => (m.id === id ? { ...m, ...draft } : m));
    },
  );
  mockDeleteModel.mockImplementation(async (id: number) => {
    models = models.filter(m => m.id !== id);
  });
});

test('精校配置：读库生成 clientId、保存地址、模型增删改选与写库失败不改快照', async () => {
  // 初始快照：未读库、默认服务地址、空列表
  expect(getProofreadConfigSnapshot()).toEqual({
    loaded: false,
    serviceBaseUrl: 'http://127.0.0.1:8999',
    clientId: '',
    models: [],
    selectedModelId: 0,
  });

  // 读库：库里 clientId 为空，应生成一个合法 clientId 并写回
  await loadProofreadConfig();
  const loaded = getProofreadConfigSnapshot();
  expect(loaded.loaded).toBe(true);
  expect(loaded.clientId.startsWith('pr_')).toBe(true);
  expect(savedRecord?.clientId).toBe(loaded.clientId);

  // 重复读库命中同一任务：不会重复写库
  mockSaveSettings.mockClear();
  await loadProofreadConfig();
  expect(mockSaveSettings).not.toHaveBeenCalled();

  // 保存服务地址：去末尾斜杠后落库并更新快照
  await setProofreadServiceBaseUrl('  http://192.168.1.5:8999/  ');
  expect(getProofreadConfigSnapshot().serviceBaseUrl).toBe(
    'http://192.168.1.5:8999',
  );
  expect(savedRecord?.serviceBaseUrl).toBe('http://192.168.1.5:8999');
  // clientId 不因改服务地址而变化
  expect(savedRecord?.clientId).toBe(loaded.clientId);

  // 非法地址：抛错且快照不变
  const beforeInvalid = getProofreadConfigSnapshot();
  await expect(setProofreadServiceBaseUrl('ftp://x')).rejects.toThrow(
    '服务地址需以 http:// 或 https:// 开头',
  );
  expect(getProofreadConfigSnapshot()).toBe(beforeInvalid);

  // 新增模型：草稿被规整后入库（KEY 允许为空）
  await addProofreadModel({
    modelName: ' qwen/qwen3-1.7b ',
    baseUrl: ' http://127.0.0.1:1234/v1/ ',
    apiKey: '',
  });
  expect(mockInsertModel).toHaveBeenCalledWith(
    {
      modelName: 'qwen/qwen3-1.7b',
      baseUrl: 'http://127.0.0.1:1234/v1',
      apiKey: '',
    },
    expect.any(Number),
  );
  expect(getProofreadConfigSnapshot().models).toHaveLength(1);
  expect(getProofreadConfigSnapshot().models[0].modelName).toBe(
    'qwen/qwen3-1.7b',
  );

  // 非法草稿：抛错且不写库
  mockInsertModel.mockClear();
  await expect(
    addProofreadModel({ modelName: '', baseUrl: 'http://a.b/v1', apiKey: '' }),
  ).rejects.toThrow('请填写模型名称');
  expect(mockInsertModel).not.toHaveBeenCalled();

  // 选中模型：写库并更新快照
  await selectProofreadModel(1);
  expect(getProofreadConfigSnapshot().selectedModelId).toBe(1);
  expect(savedRecord?.selectedModelId).toBe(1);

  // 编辑模型：写库失败时快照保持原样（同一引用）
  const beforeEdit = getProofreadConfigSnapshot();
  mockUpdateModel.mockRejectedValueOnce(new Error('db busy'));
  await expect(
    editProofreadModel(1, {
      modelName: 'qwen/qwen3-4b',
      baseUrl: 'http://127.0.0.1:1234/v1',
      apiKey: 'k',
    }),
  ).rejects.toThrow('db busy');
  expect(getProofreadConfigSnapshot()).toBe(beforeEdit);

  // 编辑成功：列表刷新为最新内容
  await editProofreadModel(1, {
    modelName: 'qwen/qwen3-4b',
    baseUrl: 'http://127.0.0.1:1234/v1',
    apiKey: 'k',
  });
  expect(getProofreadConfigSnapshot().models[0].modelName).toBe('qwen/qwen3-4b');

  // 删除选中模型：模型清空且选中项归零并写库
  await removeProofreadModel(1);
  expect(getProofreadConfigSnapshot().models).toEqual([]);
  expect(getProofreadConfigSnapshot().selectedModelId).toBe(0);
  expect(savedRecord?.selectedModelId).toBe(0);
});
