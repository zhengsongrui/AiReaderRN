/**
 * 书签仓储单元测试
 *
 * 覆盖：列表查询与行映射、新增参数、删除参数。
 * 数据库连接用假实现替换，不依赖原生 SQLite。
 */

import {
  addBookmark,
  listBookmarks,
  removeBookmark,
} from '../src/db/bookmarkRepo';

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

test('读取书签时按章节与句序返回并映射字段', async () => {
  mockExecute.mockResolvedValueOnce({
    rows: [
      {
        chapter_start: 1024,
        sentence_index: 7,
        chapter_title: '第一章',
        excerpt: '他走了。',
        created_at: 1700000000000,
      },
    ],
  });

  const list = await listBookmarks('三体');

  expect(list).toEqual([
    {
      chapterStart: 1024,
      sentenceIndex: 7,
      chapterTitle: '第一章',
      excerpt: '他走了。',
      createdAt: 1700000000000,
    },
  ]);
  const [sql, params] = mockExecute.mock.calls[0];
  expect(sql).toContain('FROM bookmarks');
  expect(sql).toContain('ORDER BY chapter_start ASC, sentence_index ASC');
  expect(params).toEqual(['三体']);
});

test('新增书签时写入章节标题快照与创建时间', async () => {
  jest.spyOn(Date, 'now').mockReturnValue(1700000001000);

  await addBookmark('三体', {
    chapterStart: 2048,
    sentenceIndex: 11,
    chapterTitle: '第二章',
    excerpt: '真的吗？',
  });

  const [sql, params] = mockExecute.mock.calls[0];
  expect(sql).toContain('INSERT OR IGNORE INTO bookmarks');
  expect(params).toEqual([
    '三体',
    2048,
    11,
    '第二章',
    '真的吗？',
    1700000001000,
  ]);
});

test('删除书签时按书键、章起点与句序号定位', async () => {
  await removeBookmark('三体', 2048, 11);

  const [sql, params] = mockExecute.mock.calls[0];
  expect(sql).toContain('DELETE FROM bookmarks');
  expect(params).toEqual(['三体', 2048, 11]);
});
