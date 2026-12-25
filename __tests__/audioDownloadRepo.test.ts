/**
 * 音频下载记录仓储单元测试
 *
 * 覆盖：upsert 参数、按书列表与行映射、单句查询、按句 / 章 / 书删除与清空、
 *       按书统计（句数与占用）。数据库连接用假实现替换。
 */

import {
  clearAllDownloads,
  deleteBookDownloads,
  deleteChapterDownloads,
  deleteSentenceDownload,
  findSentenceDownload,
  getAudioBookStats,
  listBookDownloads,
  upsertAudioDownload,
} from '../src/db/audioDownloadRepo';

/** 假连接上的 execute；mock 前缀便于 jest.mock 工厂引用 */
const mockExecute = jest.fn();

jest.mock('../src/db', () => ({
  getDb: jest.fn(async () => ({ execute: mockExecute })),
}));

beforeEach(() => {
  mockExecute.mockReset();
  mockExecute.mockResolvedValue({ rows: [], rowsAffected: 0 });
});

test('写入记录：同键覆盖扩展名、引擎、大小与时间', async () => {
  await upsertAudioDownload({
    bookKey: '三体',
    chapterStart: 1024,
    sentenceIndex: 7,
    extension: '.wav',
    engineId: 'clonetts',
    fileSize: 2048,
    createdAt: 1700000000000,
  });

  const [sql, params] = mockExecute.mock.calls[0];
  expect(sql).toContain('INSERT INTO audio_downloads');
  expect(sql).toContain('ON CONFLICT(book_key, chapter_start, sentence_index)');
  expect(params).toEqual([
    '三体',
    1024,
    7,
    '.wav',
    'clonetts',
    2048,
    1700000000000,
  ]);
});

test('读取本书记录：按章节与句序返回并映射字段', async () => {
  mockExecute.mockResolvedValueOnce({
    rows: [
      {
        book_key: '三体',
        chapter_start: 1024,
        sentence_index: 7,
        extension: '.mp3',
        engine_id: 'emotiontts',
        file_size: 4096,
        created_at: 1700000001000,
      },
    ],
  });

  const list = await listBookDownloads('三体');

  expect(list).toEqual([
    {
      bookKey: '三体',
      chapterStart: 1024,
      sentenceIndex: 7,
      extension: '.mp3',
      engineId: 'emotiontts',
      fileSize: 4096,
      createdAt: 1700000001000,
    },
  ]);
  const [sql, params] = mockExecute.mock.calls[0];
  expect(sql).toContain('FROM audio_downloads');
  expect(sql).toContain('ORDER BY chapter_start ASC, sentence_index ASC');
  expect(params).toEqual(['三体']);
});

test('单句查询：没有记录时返回 null', async () => {
  mockExecute.mockResolvedValueOnce({ rows: [] });
  await expect(findSentenceDownload('三体', 1024, 7)).resolves.toBeNull();
  const [sql, params] = mockExecute.mock.calls[0];
  expect(sql).toContain('WHERE book_key = ? AND chapter_start = ? AND sentence_index = ?');
  expect(params).toEqual(['三体', 1024, 7]);
});

test('删除与清空：按句 / 章 / 书 / 全部传参正确', async () => {
  await deleteSentenceDownload('三体', 1024, 7);
  expect(mockExecute.mock.calls[0][1]).toEqual(['三体', 1024, 7]);

  await deleteChapterDownloads('三体', 1024);
  expect(mockExecute.mock.calls[1][1]).toEqual(['三体', 1024]);

  await deleteBookDownloads('三体');
  expect(mockExecute.mock.calls[2][1]).toEqual(['三体']);

  await clearAllDownloads();
  expect(mockExecute.mock.calls[3][0]).toContain('DELETE FROM audio_downloads');
});

test('按书统计：返回句数与占用，SUM 为空按 0 处理', async () => {
  mockExecute.mockResolvedValueOnce({
    rows: [
      { book_key: '三体', count: 12, total_size: 1024 },
      { book_key: '空书', count: 1, total_size: null },
    ],
  });

  const stats = await getAudioBookStats();

  expect(stats).toEqual([
    { bookKey: '三体', count: 12, totalSize: 1024 },
    { bookKey: '空书', count: 1, totalSize: 0 },
  ]);
  const [sql] = mockExecute.mock.calls[0];
  expect(sql).toContain('GROUP BY book_key');
});
