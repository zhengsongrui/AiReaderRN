/**
 * 解析结果仓储单元测试
 *
 * 覆盖：缓存查询、解析开始标记、章节增量写入、解析完成清理、章节读取、删除。
 * 数据库连接用假实现替换，不依赖原生 SQLite。
 */

import {
  beginParsedBook,
  deleteParsedBook,
  findParsedBook,
  finishParsedBook,
  loadChapters,
  saveSealedChapter,
} from '../src/db/parsedBookRepo';

/** 假连接上的 execute 与 executeBatch；mock 前缀便于 jest.mock 工厂引用 */
const mockExecute = jest.fn();
const mockExecuteBatch = jest.fn();

// 直接替换连接入口，测试只校验 SQL 与参数组装
jest.mock('../src/db', () => ({
  getDb: jest.fn(async () => ({
    execute: mockExecute,
    executeBatch: mockExecuteBatch,
  })),
}));

beforeEach(() => {
  mockExecute.mockReset();
  mockExecuteBatch.mockReset();
  mockExecuteBatch.mockResolvedValue({ rowsAffected: 0 });
});

test('查询命中时返回缓存中的编码', async () => {
  mockExecute.mockResolvedValueOnce({ rows: [{ encoding: 'gb18030' }] });

  const record = await findParsedBook('三体', 100, 200);

  expect(record).toEqual({ encoding: 'gb18030' });
  expect(mockExecute).toHaveBeenCalledWith(
    expect.stringContaining('FROM books'),
    ['三体', 100, 200],
  );
});

test('查询未命中时返回 null', async () => {
  mockExecute.mockResolvedValueOnce({ rows: [] });

  await expect(findParsedBook('三体', 100, 200)).resolves.toBeNull();
});

test('解析开始写入未完成标记', async () => {
  mockExecute.mockResolvedValueOnce({ rows: [], rowsAffected: 1 });

  await beginParsedBook({
    key: '三体',
    path: '/mock/documents/books/三体.txt',
    size: 1024,
    mtime: 1700000000000,
    encoding: 'gb18030',
  });

  const [sql, params] = mockExecute.mock.calls[0];
  expect(sql).toContain('INSERT INTO books');
  expect(sql).toContain('complete = 0');
  expect(params.slice(0, 5)).toEqual([
    '三体',
    '/mock/documents/books/三体.txt',
    1024,
    1700000000000,
    'gb18030',
  ]);
});

test('写入已封章时带上派生正文字节区间', async () => {
  mockExecute.mockResolvedValueOnce({ rows: [], rowsAffected: 1 });

  await saveSealedChapter('三体', 0, {
    title: '第一章',
    start: 0,
    contentStart: 4,
    end: 100,
    cacheStart: 0,
    cacheEnd: 300,
  });

  const [sql, params] = mockExecute.mock.calls[0];
  expect(sql).toContain('INSERT INTO chapters');
  expect(sql).toContain('ON CONFLICT(book_key, idx)');
  expect(params).toEqual(['三体', 0, '第一章', 0, 4, 100, 0, 300]);
});

test('解析完成时置完成标记并清理多余章节', async () => {
  await finishParsedBook('三体', 2);

  const [commands] = mockExecuteBatch.mock.calls[0];
  expect(commands).toHaveLength(2);
  expect(commands[0][0]).toContain('complete = 1');
  expect(commands[1][1]).toEqual(['三体', 2]);
});

test('读取章节时按 idx 升序返回字符偏移与字节区间', async () => {
  mockExecute.mockResolvedValueOnce({
    rows: [
      {
        title: '第一章',
        start: 0,
        content_start: 4,
        end_offset: 100,
        cache_start: 0,
        cache_end: 300,
      },
      {
        title: '第二章',
        start: 100,
        content_start: 104,
        end_offset: 200,
        cache_start: 300,
        cache_end: 600,
      },
    ],
  });

  await expect(loadChapters('三体')).resolves.toEqual([
    { title: '第一章', start: 0, contentStart: 4, end: 100, cacheStart: 0, cacheEnd: 300 },
    {
      title: '第二章',
      start: 100,
      contentStart: 104,
      end: 200,
      cacheStart: 300,
      cacheEnd: 600,
    },
  ]);
  expect(mockExecute.mock.calls[0][0]).toContain('ORDER BY idx ASC');
});

test('删除时按书籍键删除 books 行', async () => {
  mockExecute.mockResolvedValueOnce({ rows: [], rowsAffected: 1 });

  await deleteParsedBook('三体');

  expect(mockExecute).toHaveBeenCalledWith(
    'DELETE FROM books WHERE key = ?;',
    ['三体'],
  );
});
