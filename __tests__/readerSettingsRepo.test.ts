/**
 * 阅读外观设置仓储单元测试
 *
 * 覆盖：设置读取映射 / 无记录返回 null、UPSERT 的 SQL 与参数组装。
 * 数据库连接用假实现替换，不依赖原生 SQLite。
 */

import {
  ensureReaderSettings,
  loadReaderSettings,
  saveReaderSettings,
} from '../src/db/readerSettingsRepo';
import type { ReaderSettings } from '../src/types/reader.types';

/** 假连接上的 execute；mock 前缀便于 jest.mock 工厂引用 */
const mockExecute = jest.fn();

jest.mock('../src/db', () => ({
  getDb: jest.fn(async () => ({ execute: mockExecute })),
}));

/** 测试用设置：覆盖全部字段，便于校验列顺序 */
const SETTINGS: ReaderSettings = {
  backgroundColor: '#F5EFE0',
  backgroundOpacity: 0.8,
  fontSize: 18,
  fontWeight: 'normal',
  fontColor: '#000000',
  lineHeight: 30,
  paragraphSpacing: 16,
};

beforeEach(() => {
  mockExecute.mockReset();
  mockExecute.mockResolvedValue({ rows: [], rowsAffected: 0 });
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('有记录时映射为设置对象', async () => {
  mockExecute.mockResolvedValueOnce({
    rows: [
      {
        background_color: '#F5EFE0',
        background_opacity: 0.8,
        font_size: 18,
        font_weight: 'normal',
        font_color: '#000000',
        line_height: 30,
        paragraph_spacing: 16,
      },
    ],
  });

  await expect(loadReaderSettings()).resolves.toEqual(SETTINGS);
  expect(mockExecute).toHaveBeenCalledWith(
    expect.stringContaining('FROM reader_settings'),
    [1],
  );
});

test('历史中等字重读取时归一到常规', async () => {
  mockExecute.mockResolvedValueOnce({
    rows: [
      {
        background_color: '#F5EFE0',
        background_opacity: 0.8,
        font_size: 18,
        // 旧版本可能保存过 medium，读取时应归一到 normal
        font_weight: 'medium',
        font_color: '#000000',
        line_height: 30,
        paragraph_spacing: 16,
      },
    ],
  });

  await expect(loadReaderSettings()).resolves.toEqual(SETTINGS);
});

test('没有记录时返回 null', async () => {
  mockExecute.mockResolvedValueOnce({ rows: [] });

  await expect(loadReaderSettings()).resolves.toBeNull();
});

test('保存设置时覆盖同一行', async () => {
  await saveReaderSettings(SETTINGS);

  const [sql, params] = mockExecute.mock.calls[0];
  expect(sql).toContain('INSERT INTO reader_settings');
  expect(sql).toContain('ON CONFLICT(id) DO UPDATE');
  expect(sql).toContain('font_weight');
  expect(params).toEqual([
    1,
    '#F5EFE0',
    0.8,
    18,
    'normal',
    '#000000',
    30,
    16,
  ]);
});

test('初始化默认设置时忽略已有记录', async () => {
  await ensureReaderSettings(SETTINGS);

  const [sql, params] = mockExecute.mock.calls[0];
  expect(sql).toContain('INSERT OR IGNORE INTO reader_settings');
  expect(params).toEqual([
    1,
    '#F5EFE0',
    0.8,
    18,
    'normal',
    '#000000',
    30,
    16,
  ]);
});
