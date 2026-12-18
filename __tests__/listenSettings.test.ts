/**
 * 听书设置单元测试
 *
 * 覆盖：语速工具、读库映射与默认值、幂等加载、切换引擎、更新参数、默认值初始化。
 * 数据库连接用假实现替换，不依赖原生 SQLite。
 */

import {
  DEFAULT_LISTEN_SETTINGS,
  clampTtsPrefetchCount,
  clampTtsSpeed,
  ensureListenSettingsDefaults,
  formatTtsPrefetchCount,
  formatTtsSpeed,
  getListenSettings,
  loadListenSettings,
  setListenEngine,
  updateListenSettings,
} from '../src/services/common/listenSettings';

/** 假连接上的 execute；mock 前缀便于 jest.mock 工厂引用 */
const mockExecute = jest.fn();

jest.mock('../src/db', () => ({
  getDb: jest.fn(async () => ({ execute: mockExecute })),
}));

beforeEach(() => {
  mockExecute.mockReset();
  mockExecute.mockResolvedValue({ rows: [], rowsAffected: 0 });
});

test('语速档位规整与展示', () => {
  expect(clampTtsSpeed(3)).toBe(6);
  expect(clampTtsSpeed(99)).toBe(16);
  expect(clampTtsSpeed(Number.NaN)).toBe(10);
  expect(formatTtsSpeed(10)).toBe('1.0x');
  expect(formatTtsSpeed(12)).toBe('1.2x');
});

test('预取句数规整与展示', () => {
  expect(clampTtsPrefetchCount(-1)).toBe(0);
  expect(clampTtsPrefetchCount(99)).toBe(5);
  expect(clampTtsPrefetchCount(Number.NaN)).toBe(2);
  expect(formatTtsPrefetchCount(0)).toBe('关闭');
  expect(formatTtsPrefetchCount(3)).toBe('3 句');
});

test('听书设置加载、切换引擎、更新参数与默认值初始化', async () => {
  // 首次读库：映射单行记录，缺失字段回落默认值
  mockExecute.mockResolvedValueOnce({
    rows: [
      {
        engine_id: 'clonetts',
        system_speed: 12,
        clone_base_url: 'http://192.168.1.10:8883',
        clone_voice: 'e60043',
        clone_speed: 8,
        clone_prefetch_count: 4,
      },
    ],
  });
  await loadListenSettings();
  const stored = {
    engineId: 'clonetts',
    systemSpeed: 12,
    cloneBaseUrl: 'http://192.168.1.10:8883',
    cloneVoice: 'e60043',
    cloneSpeed: 8,
    clonePrefetchCount: 4,
  };
  expect(getListenSettings()).toEqual(stored);

  // 已加载后再次调用不重复读库
  await loadListenSettings();
  expect(mockExecute).toHaveBeenCalledTimes(1);

  // 切换当前引擎：内存立即生效并 UPSERT 同一行
  await setListenEngine('system');
  expect(getListenSettings().engineId).toBe('system');
  const [engineSql, engineParams] = mockExecute.mock.calls[1];
  expect(engineSql).toContain('INSERT INTO listen_settings');
  expect(engineSql).toContain('ON CONFLICT(id) DO UPDATE');
  expect(engineParams).toEqual([
    1,
    'system',
    12,
    'http://192.168.1.10:8883',
    'e60043',
    8,
    4,
  ]);

  // 更新参数：合并字段后整行保存
  await updateListenSettings({
    systemSpeed: 10,
    cloneSpeed: 14,
    clonePrefetchCount: 3,
  });
  expect(getListenSettings()).toEqual({
    ...stored,
    engineId: 'system',
    systemSpeed: 10,
    cloneSpeed: 14,
    clonePrefetchCount: 3,
  });
  const [, updateParams] = mockExecute.mock.calls[2];
  expect(updateParams).toEqual([
    1,
    'system',
    10,
    'http://192.168.1.10:8883',
    'e60043',
    14,
    3,
  ]);

  // 默认值初始化：INSERT OR IGNORE 写入默认行
  await ensureListenSettingsDefaults();
  const [ensureSql, ensureParams] = mockExecute.mock.calls[3];
  expect(ensureSql).toContain('INSERT OR IGNORE INTO listen_settings');
  expect(ensureParams).toEqual([
    1,
    DEFAULT_LISTEN_SETTINGS.engineId,
    DEFAULT_LISTEN_SETTINGS.systemSpeed,
    DEFAULT_LISTEN_SETTINGS.cloneBaseUrl,
    DEFAULT_LISTEN_SETTINGS.cloneVoice,
    DEFAULT_LISTEN_SETTINGS.cloneSpeed,
    DEFAULT_LISTEN_SETTINGS.clonePrefetchCount,
  ]);
});
