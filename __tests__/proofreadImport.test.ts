/**
 * AI 精校结果导入书架单元测试
 *
 * 覆盖：新书文件命名与重名避让、下载成功后返回新书条目、下载失败清理半成品。
 * 下载与文件系统全部用 mock 替换，不依赖原生模块。
 */

import { fs } from 'react-native-blob-util';

import {
  buildProofreadBookFileName,
  importProofreadResult,
} from '../src/services/proofread/proofreadImport';

/** downloadProofreadFileTo 桩：每个用例重新设定行为 */
const mockDownloadProofreadFileTo = jest.fn();

jest.mock('../src/services/proofread/proofreadApi', () => ({
  downloadProofreadFileTo: (params: unknown) =>
    mockDownloadProofreadFileTo(params),
}));

/** fs 桩收窄 */
const mockedFs = fs as unknown as {
  exists: jest.Mock;
  mkdir: jest.Mock;
  unlink: jest.Mock;
};

/** 精校结果条目 */
const FILE_ITEM = {
  jobId: 'job-1',
  filename: '斗破苍穹.txt',
  size: 2048,
  createdAt: 1767164280000,
  expiresAt: 1767769080000,
};

beforeEach(() => {
  mockDownloadProofreadFileTo.mockReset();
  mockedFs.exists.mockReset();
  mockedFs.mkdir.mockReset();
  mockedFs.unlink.mockReset();
  mockedFs.mkdir.mockResolvedValue(undefined);
  mockedFs.unlink.mockResolvedValue(undefined);
});

test('新书文件名：原文件名去 .txt 后追加 _AI精校版，无文件名时用兜底名', () => {
  expect(buildProofreadBookFileName('斗破苍穹.txt')).toBe(
    '斗破苍穹_AI精校版.txt',
  );
  expect(buildProofreadBookFileName('斗破苍穹')).toBe('斗破苍穹_AI精校版.txt');
  expect(buildProofreadBookFileName('斗破苍穹.TXT')).toBe(
    '斗破苍穹_AI精校版.txt',
  );
  expect(buildProofreadBookFileName('')).toBe('AI精校结果_AI精校版.txt');
});

test('导入成功：下载到 books 目录并返回新书条目', async () => {
  // 只有 books 目录存在，目标文件不存在 → 用原始名
  mockedFs.exists.mockImplementation(
    async (path: string) => path === '/mock/documents/books',
  );
  mockDownloadProofreadFileTo.mockResolvedValue(2048);

  const book = await importProofreadResult({
    serviceBaseUrl: 'http://127.0.0.1:8999',
    clientId: 'pr_abc123',
    file: FILE_ITEM,
  });

  expect(mockDownloadProofreadFileTo).toHaveBeenCalledWith({
    serviceBaseUrl: 'http://127.0.0.1:8999',
    clientId: 'pr_abc123',
    jobId: 'job-1',
    destPath: '/mock/documents/books/斗破苍穹_AI精校版.txt',
  });
  expect(book.id).toBe('/mock/documents/books/斗破苍穹_AI精校版.txt');
  expect(book.name).toBe('斗破苍穹_AI精校版');
  expect(mockedFs.unlink).not.toHaveBeenCalled();
});

test('重名避让：目标已存在时追加序号，不覆盖旧文件', async () => {
  const existing = new Set([
    '/mock/documents/books',
    '/mock/documents/books/斗破苍穹_AI精校版.txt',
  ]);
  mockedFs.exists.mockImplementation(async (path: string) => existing.has(path));
  mockDownloadProofreadFileTo.mockResolvedValue(1024);

  const book = await importProofreadResult({
    serviceBaseUrl: 'http://127.0.0.1:8999',
    clientId: 'pr_abc123',
    file: FILE_ITEM,
  });

  expect(book.id).toBe('/mock/documents/books/斗破苍穹_AI精校版 (1).txt');
  expect(mockDownloadProofreadFileTo).toHaveBeenCalledWith(
    expect.objectContaining({
      destPath: '/mock/documents/books/斗破苍穹_AI精校版 (1).txt',
    }),
  );
});

test('下载失败：抛出错误并清理目标半成品', async () => {
  mockedFs.exists.mockImplementation(
    async (path: string) => path === '/mock/documents/books',
  );
  mockDownloadProofreadFileTo.mockRejectedValue(
    new Error('文件不存在或已过期'),
  );

  await expect(
    importProofreadResult({
      serviceBaseUrl: 'http://127.0.0.1:8999',
      clientId: 'pr_abc123',
      file: FILE_ITEM,
    }),
  ).rejects.toThrow('文件不存在或已过期');

  expect(mockedFs.unlink).toHaveBeenCalledWith(
    '/mock/documents/books/斗破苍穹_AI精校版.txt',
  );
});
