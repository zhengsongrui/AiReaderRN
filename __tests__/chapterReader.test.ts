/**
 * 章节正文读取单元测试
 *
 * 覆盖四条路径：
 * 1. 命中派生正文：按字节区间直读并去掉标题行。
 * 2. 派生正文缺失：降级为原书解码后按字符偏移切片。
 * 3. 旧数据没有字节区间：不读派生正文，直接走降级。
 * 4. 没有解析记录：抛错，由阅读页提示。
 */

import { fs } from 'react-native-blob-util';

import { findParsedBook } from '../src/db/parsedBookRepo';
import { readChapterText } from '../src/services/reader/chapterReader';
import { decodeFile } from '../src/services/common/parse/textDecoder';
import type { ShelfBook } from '../src/types/book.types';
import type { ParsedChapterSpan } from '../src/types/parse.types';

jest.mock('../src/db/parsedBookRepo', () => ({
  findParsedBook: jest.fn(),
}));

jest.mock('../src/services/common/parse/textDecoder', () => {
  const actual = jest.requireActual(
    '../src/services/common/parse/textDecoder',
  );
  return {
    ...actual,
    decodeFile: jest.fn(),
  };
});

/** 把 mock 后的 fs 收窄成测试需要的方法 */
const mockedFs = fs as unknown as {
  exists: jest.Mock;
  read: jest.Mock;
  stat: jest.Mock;
};

const mockedFindParsedBook = findParsedBook as jest.Mock;
const mockedDecodeFile = decodeFile as jest.Mock;

/** 固定的书架条目与章节：标题占 4 个字符，"正文一" 占 3 个字符 */
const BOOK: ShelfBook = {
  id: '/mock/documents/books/三体.txt',
  name: '三体',
  sizeText: '1 KB',
};

const CHAPTER: ParsedChapterSpan = {
  title: '第一章',
  start: 0,
  contentStart: 4,
  end: 7,
  cacheStart: 0,
  cacheEnd: 24,
};

beforeEach(() => {
  jest.clearAllMocks();
});

test('命中派生正文时按字节区间直读并去掉标题行', async () => {
  mockedFs.exists.mockResolvedValueOnce(true);
  mockedFs.read.mockResolvedValueOnce('第一章\n正文一');

  await expect(readChapterText(BOOK, CHAPTER)).resolves.toBe('正文一');

  expect(mockedFs.read).toHaveBeenCalledWith(
    '/mock/documents/text/三体.txt',
    { position: 0, length: 24, encoding: 'utf8' },
  );
  // 命中后不再回退到原书解码
  expect(mockedDecodeFile).not.toHaveBeenCalled();
});

test('派生正文缺失时回退原书解码并按字符偏移切片', async () => {
  mockedFs.exists.mockResolvedValueOnce(false);
  mockedFs.stat.mockResolvedValueOnce({ size: 100, lastModified: 1 });
  mockedFindParsedBook.mockResolvedValueOnce({ encoding: 'utf8' });
  mockedDecodeFile.mockResolvedValueOnce('第一章\n正文一\n第二章');

  await expect(readChapterText(BOOK, CHAPTER)).resolves.toBe('正文一');

  expect(mockedDecodeFile).toHaveBeenCalledWith(BOOK.id, 100, 'utf8');
});

test('降级路径先归一 BOM 与 CRLF 再按字符偏移切片', async () => {
  mockedFs.exists.mockResolvedValueOnce(false);
  mockedFs.stat.mockResolvedValueOnce({ size: 200, lastModified: 2 });
  mockedFindParsedBook.mockResolvedValueOnce({ encoding: 'utf8' });
  // 原始解码结果带 BOM 与 CRLF；章节偏移基于规范化后的文本
  mockedDecodeFile.mockResolvedValueOnce('\uFEFF第一章\r\n正文一\r\n第二章');

  await expect(readChapterText(BOOK, CHAPTER)).resolves.toBe('正文一');
});

test('旧数据没有字节区间时不读派生正文', async () => {
  const legacy: ParsedChapterSpan = { ...CHAPTER, cacheEnd: 0 };
  mockedFs.stat.mockResolvedValueOnce({ size: 100, lastModified: 1 });
  mockedFindParsedBook.mockResolvedValueOnce({ encoding: 'gb18030' });
  mockedDecodeFile.mockResolvedValueOnce('第一章\n正文一');

  await expect(readChapterText(BOOK, legacy)).resolves.toBe('正文一');

  expect(mockedFs.read).not.toHaveBeenCalled();
  expect(mockedDecodeFile).toHaveBeenCalledWith(BOOK.id, 100, 'gb18030');
});

test('没有解析记录时抛错', async () => {
  const legacy: ParsedChapterSpan = { ...CHAPTER, cacheEnd: 0 };
  mockedFs.stat.mockResolvedValueOnce({ size: 100, lastModified: 1 });
  mockedFindParsedBook.mockResolvedValueOnce(null);

  await expect(readChapterText(BOOK, legacy)).rejects.toThrow('解析记录');
});
