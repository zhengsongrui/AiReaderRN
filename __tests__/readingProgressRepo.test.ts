/**
 * 阅读进度仓储单元测试
 *
 * 覆盖：进度查询命中 / 未命中、UPSERT 的 SQL 与参数组装。
 * 数据库连接用假实现替换，不依赖原生 SQLite。
 */

import {
  loadReadingProgress,
  saveReadingProgress,
} from '../src/db/readingProgressRepo';

/** 假连接上的 execute；mock 前缀便于 jest.mock 工厂引用 */
const mockExecute = jest.fn();

jest.mock('../src/db', () => ({
  getDb: jest.fn(async () => ({ execute: mockExecute })),
}));

beforeEach(() => {
  mockExecute.mockReset();
  mockExecute.mockResolvedValue({ rows: [], rowsAffected: 0 });
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('命中进度时返回章与句锚点', async () => {
  mockExecute.mockResolvedValueOnce({
    rows: [{ chapter_start: 1024, chapter_index: 2, sentence_index: 7 }],
  });

  const anchor = await loadReadingProgress('三体');

  expect(anchor).toEqual({
    chapterStart: 1024,
    chapterIndex: 2,
    sentenceIndex: 7,
  });
  expect(mockExecute).toHaveBeenCalledWith(
    expect.stringContaining('FROM reading_progress'),
    ['三体'],
  );
});

test('没有进度时返回 null', async () => {
  mockExecute.mockResolvedValueOnce({ rows: [] });

  await expect(loadReadingProgress('三体')).resolves.toBeNull();
});

test('保存进度时覆盖同一本书的旧锚点', async () => {
  jest.spyOn(Date, 'now').mockReturnValue(1700000000000);

  await saveReadingProgress('三体', {
    chapterStart: 2048,
    chapterIndex: 3,
    sentenceIndex: 11,
  });

  const [sql, params] = mockExecute.mock.calls[0];
  expect(sql).toContain('INSERT INTO reading_progress');
  expect(sql).toContain('ON CONFLICT(book_key) DO UPDATE');
  expect(params).toEqual(['三体', 2048, 3, 11, 1700000000000]);
});
