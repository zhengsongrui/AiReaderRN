/**
 * 本机精校 IO 编排单元测试
 *
 * 覆盖：
 * 1. 另存新书：命名 {原名}_本机精校版.txt、内容为精校后的 UTF-8。
 * 2. 源书只读：只对源路径 stat / read，不写入、不删除。
 * 3. 重名避让：目标已存在时追加序号，不覆盖已有文件。
 * 4. 失败清理：写入失败删除半成品并抛出统一文案。
 * 5. 空内容源书被拒绝。
 * 6. 取消：抛出取消错误且不写任何文件。
 */

import { TextEncoder } from 'text-encoding';
import { fs } from 'react-native-blob-util';

import { PolishCancelledError, polishBookCopy } from '../src/services/shelf';

/** 把 mock 后的 fs 收窄成测试需要的写方法集合 */
const mockedFs = fs as unknown as {
  exists: jest.Mock;
  mkdir: jest.Mock;
  read: jest.Mock;
  stat: jest.Mock;
  writeFile: jest.Mock;
  appendFile: jest.Mock;
  unlink: jest.Mock;
};

const BOOKS_DIR = '/mock/documents/books';
const SOURCE_PATH = `${BOOKS_DIR}/源书.txt`;
const TARGET_PATH = `${BOOKS_DIR}/源书_本机精校版.txt`;

const encoder = new TextEncoder();

const SOURCE_BOOK = {
  id: SOURCE_PATH,
  name: '源书',
  sizeText: '1 KB',
};

/**
 * 为一次精校用例准备源文件字节与 fs 桩。
 *
 * - 源路径只提供 stat / read；
 * - 写入按路径记录到 writes，stat 目标路径时按已写入内容返回大小；
 * - exists 默认只有 books 目录存在，可通过 existingTargets 追加已存在文件。
 */
function mockSource(content: string, existingTargets: string[] = []) {
  const bytes = encoder.encode(content);
  const writes: Record<string, string> = {};
  const existing = new Set<string>([BOOKS_DIR, ...existingTargets]);

  mockedFs.exists.mockImplementation(async (path: string) =>
    existing.has(path),
  );
  mockedFs.mkdir.mockResolvedValue(undefined);
  mockedFs.read.mockImplementation(
    async (
      _path: string,
      options: { position: number; length: number },
    ) => bytes.slice(options.position, options.position + options.length),
  );
  mockedFs.stat.mockImplementation(async (path: string) => {
    if (path === SOURCE_PATH) {
      return { size: bytes.length };
    }
    if (path in writes) {
      return { size: encoder.encode(writes[path]).length };
    }
    throw new Error('not found');
  });
  mockedFs.writeFile.mockImplementation(
    async (path: string, data: string) => {
      writes[path] = data;
      return 0;
    },
  );
  mockedFs.appendFile.mockImplementation(
    async (path: string, chunk: string) => {
      writes[path] = (writes[path] ?? '') + chunk;
      return 0;
    },
  );
  mockedFs.unlink.mockResolvedValue(undefined);

  return { bytes, writes };
}

beforeEach(() => {
  jest.clearAllMocks();
});

test('精校另存为 原名_本机精校版.txt，源书只读', async () => {
  const raw =
    '\uFEFF第一章 开始\r\n\r\n\r\n\u3000\u3000他走了,然后回头!\r\n';
  const { writes } = mockSource(raw);

  const result = await polishBookCopy(SOURCE_BOOK);

  // 返回的新书条目指向新文件
  expect(result.book.id).toBe(TARGET_PATH);
  expect(result.book.name).toBe('源书_本机精校版');
  expect(result.book.sizeText).toMatch(/\d+(\.\d+)? (KB|MB)/);
  expect(result.stats.chapterCount).toBe(1);

  // 新文件内容已清理与全半角统一，统一为 LF / UTF-8 无 BOM；
  // 连续空行被合并为一个空行
  const written = writes[TARGET_PATH];
  expect(written).toBe('第一章 开始\n\n他走了，然后回头！');
  expect(written).not.toContain('\r');
  expect(written).not.toContain('\uFEFF');

  // 源路径只读：没有写入、没有删除，读取只针对源路径
  expect(writes[SOURCE_PATH]).toBeUndefined();
  expect(mockedFs.writeFile).not.toHaveBeenCalledWith(
    SOURCE_PATH,
    expect.anything(),
    expect.anything(),
  );
  expect(mockedFs.unlink).not.toHaveBeenCalled();
  for (const call of mockedFs.read.mock.calls) {
    expect(call[0]).toBe(SOURCE_PATH);
  }
});

test('目标重名时追加序号，不覆盖已有精校版', async () => {
  const { writes } = mockSource('第一章 开始\n正文', [TARGET_PATH]);

  const result = await polishBookCopy(SOURCE_BOOK);
  const conflictTarget = `${BOOKS_DIR}/源书_本机精校版 (1).txt`;

  expect(result.book.id).toBe(conflictTarget);
  expect(result.book.name).toBe('源书_本机精校版 (1)');
  expect(writes[conflictTarget]).toBe('第一章 开始\n正文');
  expect(writes[TARGET_PATH]).toBeUndefined();
});

test('写入失败时清理半成品并抛出统一错误文案', async () => {
  mockSource('第一章 开始\n正文');
  mockedFs.appendFile.mockRejectedValueOnce(new Error('disk full'));

  await expect(polishBookCopy(SOURCE_BOOK)).rejects.toThrow(
    '精校失败，请稍后重试',
  );

  // 失败清理只针对新文件路径，源书不受影响
  expect(mockedFs.unlink).toHaveBeenCalledWith(TARGET_PATH);
  expect(mockedFs.unlink).not.toHaveBeenCalledWith(SOURCE_PATH);
});

test('空源书被拒绝且不写任何文件', async () => {
  mockSource('');

  await expect(polishBookCopy(SOURCE_BOOK)).rejects.toThrow(
    '书籍内容为空，无法精校',
  );

  expect(mockedFs.writeFile).not.toHaveBeenCalled();
});

test('只有空白字符的源书被拒绝且不写任何文件', async () => {
  mockSource('\r\n\r\n   \r\n');

  await expect(polishBookCopy(SOURCE_BOOK)).rejects.toThrow(
    '书籍内容为空，无法精校',
  );

  expect(mockedFs.writeFile).not.toHaveBeenCalled();
});

test('用户取消时抛出取消错误且不写任何文件', async () => {
  mockSource('第一章 开始\n正文');

  await expect(
    polishBookCopy(SOURCE_BOOK, { isCancelled: () => true }),
  ).rejects.toBeInstanceOf(PolishCancelledError);

  // 取消发生在写入前：既没有建新文件，也没有删源书
  expect(mockedFs.writeFile).not.toHaveBeenCalled();
  expect(mockedFs.unlink).not.toHaveBeenCalled();
});
