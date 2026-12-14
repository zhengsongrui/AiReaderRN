/**
 * 解析状态仓库单元测试
 *
 * 覆盖：启动后先进入 parsing；解析完成为 ready；已完成不重复执行；
 *       删除书籍后状态清除且可重新启动；命中数据库缓存时直接完成；
 *       章节落盘后才发布到状态；取消解析后清理记录与派生正文。
 */

import { TextEncoder } from 'text-encoding';
import { fs } from 'react-native-blob-util';

import {
  deleteParsedBook,
  findParsedBook,
  loadChapters,
  saveSealedChapter,
} from '../src/db/parsedBookRepo';
import {
  clearBookParse,
  getBookParseState,
  restoreParsedBook,
  startBookParse,
} from '../src/services/common/bookParseStore';
import type { ShelfBook } from '../src/types/book.types';

// 仓储层不在本文件覆盖，统一替换为空实现，避免依赖原生 SQLite
jest.mock('../src/db/parsedBookRepo', () => ({
  findParsedBook: jest.fn(async () => null),
  loadChapters: jest.fn(async () => []),
  beginParsedBook: jest.fn(async () => undefined),
  saveSealedChapter: jest.fn(async () => undefined),
  finishParsedBook: jest.fn(async () => undefined),
  deleteParsedBook: jest.fn(async () => undefined),
}));

/** 把 mock 后的 fs 收窄成测试需要的方法 */
const mockedFs = fs as unknown as { read: jest.Mock; stat: jest.Mock };

/** 等待 mock 文件系统与解析链路的异步任务落地 */
function flush(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 10));
}

/** 构造一条测试用书架条目 */
function makeBook(id: string): ShelfBook {
  return { id, name: '测试书', sizeText: '1 KB' };
}

test('启动解析后先进入 parsing，完成后变为 ready 且进度为 1', async () => {
  const book = makeBook('/mock/documents/books/a.txt');

  startBookParse(book);
  expect(getBookParseState(book.id).status).toBe('parsing');

  await flush();
  const state = getBookParseState(book.id);
  expect(state.status).toBe('ready');
  expect(state.progress).toBe(1);
  // 空文件也会兜底一章，保证阅读页始终有可显示内容
  expect(state.chapters).toHaveLength(1);
});

test('已完成的解析再次启动不会重复执行', async () => {
  const book = makeBook('/mock/documents/books/b.txt');

  startBookParse(book);
  await flush();

  startBookParse(book);
  expect(getBookParseState(book.id).status).toBe('ready');
});

test('清除解析状态后回到 idle，重新启动可再次解析', async () => {
  const book = makeBook('/mock/documents/books/c.txt');

  startBookParse(book);
  await flush();
  expect(getBookParseState(book.id).status).toBe('ready');

  // 删除书籍时清除内存状态
  clearBookParse(book.id);
  const idle = getBookParseState(book.id);
  expect(idle.status).toBe('idle');
  expect(idle.progress).toBe(0);
  expect(idle.chapters).toEqual([]);

  // 同一路径重新导入后应能正常重新解析
  startBookParse(book);
  await flush();
  expect(getBookParseState(book.id).status).toBe('ready');
});

test('命中数据库缓存时直接完成，不再读取正文', async () => {
  const book = makeBook('/mock/documents/books/d.txt');

  // 第一次查询视为缓存命中，并返回已入库的章节索引
  (findParsedBook as jest.Mock).mockResolvedValueOnce({ encoding: 'utf8' });
  (loadChapters as jest.Mock).mockResolvedValueOnce([
    { title: '第一章', start: 0, contentStart: 4, end: 100 },
  ]);
  mockedFs.read.mockClear();

  startBookParse(book);
  await flush();

  const state = getBookParseState(book.id);
  expect(state.status).toBe('ready');
  expect(state.chapters).toHaveLength(1);
  expect(mockedFs.read).not.toHaveBeenCalled();
});

test('章节要等正文与索引落盘后才进入状态', async () => {
  const book = makeBook('/mock/documents/books/g.txt');
  const bytes = new TextEncoder().encode('第一章\naaa\n第二章\nbbb\n');
  mockedFs.stat.mockResolvedValueOnce({ size: bytes.length, lastModified: 1 });
  // 编码采样与正文分块都按 position/length 从同一段字节里切
  mockedFs.read.mockImplementation(
    async (_path: string, options: { position: number; length: number }) =>
      bytes.slice(options.position, options.position + options.length),
  );

  // 入库挂起：模拟"已封章但正文与索引还没写完"
  let release: () => void = () => {};
  (saveSealedChapter as jest.Mock).mockImplementationOnce(
    () =>
      new Promise<void>(resolve => {
        release = resolve;
      }),
  );

  startBookParse(book);
  await flush();

  // 尚未落盘，状态里不能出现这一章，否则阅读页会读到半截正文
  expect(getBookParseState(book.id).chapters).toHaveLength(0);

  release();
  await flush();

  expect(getBookParseState(book.id).chapters.length).toBeGreaterThan(0);
});

test('取消解析后清理记录与派生正文', async () => {
  const book = makeBook('/mock/documents/books/h.txt');
  mockedFs.stat.mockResolvedValueOnce({ size: 1000, lastModified: 1 });
  mockedFs.read.mockImplementation(
    async (_path: string, options: { position: number; length: number }) =>
      new Uint8Array(options.length),
  );

  startBookParse(book);
  // 模拟删除书籍：取消进行中的解析
  clearBookParse(book.id);
  await flush();
  await flush();

  expect(deleteParsedBook).toHaveBeenCalledWith('h');
});

test('启动恢复只查缓存：命中置为 ready，未命中保持 idle', async () => {
  const hit = makeBook('/mock/documents/books/e.txt');
  (findParsedBook as jest.Mock).mockResolvedValueOnce({ encoding: 'utf8' });
  (loadChapters as jest.Mock).mockResolvedValueOnce([]);

  await restoreParsedBook(hit);
  expect(getBookParseState(hit.id).status).toBe('ready');

  const miss = makeBook('/mock/documents/books/f.txt');
  (findParsedBook as jest.Mock).mockResolvedValueOnce(null);

  await restoreParsedBook(miss);
  expect(getBookParseState(miss.id).status).toBe('idle');
});
