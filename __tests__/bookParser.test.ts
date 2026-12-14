/**
 * 解析内核单元测试（V03-2a）
 *
 * 覆盖：
 * 1. 文件头编码识别。
 * 2. 章节索引构建。
 * 3. 用 mock 文件系统跑完整解析流程。
 */

import { TextEncoder } from 'text-encoding';
import { fs } from 'react-native-blob-util';

import type { BookEncoding } from '../src/types/book.types';
import type { ParsedChapterSpan } from '../src/types/parse.types';
import {
  ParseCancelledError,
  parseBookFileStream,
} from '../src/services/common/parse/bookFileParser';
import {
  buildChapterIndex,
  createChapterScanner,
} from '../src/services/common/parse/chapterIndexBuilder';
import { detectEncoding } from '../src/services/common/parse/encodingDetector';

/** 把 mock 后的 fs 收窄成测试需要的两个方法 */
const mockedFs = fs as unknown as {
  read: jest.Mock;
  stat: jest.Mock;
};

/** 构造 UTF-8 字节 */
function utf8Bytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

/** 构造带 BOM 的 UTF-16LE 字节 */
function utf16leBytes(text: string): Uint8Array {
  const bytes = new Uint8Array(2 + text.length * 2);
  bytes[0] = 0xff;
  bytes[1] = 0xfe;

  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    bytes[2 + index * 2] = code % 256;
    bytes[3 + index * 2] = Math.floor(code / 256);
  }

  return bytes;
}

/** 让 fs.read 按 position 与 length 返回字节切片 */
function mockReadBytes(bytes: Uint8Array): void {
  mockedFs.read.mockImplementation(
    async (
      _path: string,
      options: { position: number; length: number },
    ) => bytes.slice(options.position, options.position + options.length),
  );
}

describe('detectEncoding', () => {
  test('识别 UTF-8 BOM', () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, 0x41]);
    expect(detectEncoding(bytes)).toBe('utf8');
  });

  test('识别 UTF-16LE BOM', () => {
    const bytes = new Uint8Array([0xff, 0xfe, 0x2d, 0x4e]);
    expect(detectEncoding(bytes)).toBe('utf16le');
  });

  test('识别 UTF-16BE BOM', () => {
    const bytes = new Uint8Array([0xfe, 0xff, 0x4e, 0x2d]);
    expect(detectEncoding(bytes)).toBe('utf16be');
  });

  test('纯 ASCII 按 UTF-8 处理', () => {
    const bytes = new Uint8Array([0x48, 0x65, 0x6c, 0x6c, 0x6f]);
    expect(detectEncoding(bytes)).toBe('utf8');
  });

  test('合法 UTF-8 中文按 UTF-8 处理', () => {
    expect(detectEncoding(utf8Bytes('中文'))).toBe('utf8');
  });

  test('非法 UTF-8 的 GBK 字节回退 GB18030', () => {
    const bytes = new Uint8Array([0xd6, 0xd0, 0xce, 0xc4]);
    expect(detectEncoding(bytes)).toBe('gb18030');
  });

  test('空采样按 UTF-8 处理', () => {
    expect(detectEncoding(new Uint8Array(0))).toBe('utf8');
  });
});

describe('buildChapterIndex', () => {
  test('按章节标题切分并给出正确边界', () => {
    const text = '第一章 开始\n正文一\n第二章 继续\n正文二';
    const chapters = buildChapterIndex(text, '测试书');

    expect(chapters).toHaveLength(2);
    expect(chapters[0].title).toBe('第一章 开始');
    expect(chapters[0].start).toBe(0);
    expect(text.slice(chapters[0].contentStart, chapters[0].end)).toBe(
      '正文一\n',
    );
    expect(chapters[1].title).toBe('第二章 继续');
    expect(text.slice(chapters[1].contentStart, chapters[1].end)).toBe(
      '正文二',
    );
  });

  test('第一个标题前有正文时追加开篇', () => {
    const text = '开篇内容\n第一章 开始\n正文';
    const chapters = buildChapterIndex(text, '测试书');

    expect(chapters).toHaveLength(2);
    expect(chapters[0].title).toBe('开篇');
    expect(chapters[0].start).toBe(0);
    expect(chapters[0].end).toBe(text.indexOf('第一章'));
    expect(text.slice(chapters[0].contentStart, chapters[0].end)).toBe(
      '开篇内容\n',
    );
  });

  test('无标题时兜底整书一章', () => {
    const text = '这是一段没有章节标题的正文';
    const chapters = buildChapterIndex(text, '测试书');

    expect(chapters).toEqual([
      {
        title: '测试书',
        start: 0,
        contentStart: 0,
        end: text.length,
      },
    ]);
  });

  test('空文本兜底一章且不崩溃', () => {
    expect(buildChapterIndex('', '测试书')).toEqual([
      {
        title: '测试书',
        start: 0,
        contentStart: 0,
        end: 0,
      },
    ]);
  });
});

describe('parseBookFileStream 完整解码', () => {
  beforeEach(() => {
    mockedFs.read.mockReset();
    mockedFs.stat.mockReset();
  });

  /** 让 stat 返回指定长度，再跑一次流式解析并收集回调结果 */
  async function runStream(path: string, name: string, bytes: Uint8Array) {
    mockedFs.stat.mockResolvedValue({
      filename: path.slice(path.lastIndexOf('/') + 1),
      path,
      size: bytes.length,
      type: 'file',
      lastModified: 0,
      created: null,
    });
    mockReadBytes(bytes);

    const parts: string[] = [];
    const chapters: ParsedChapterSpan[] = [];
    let encoding: BookEncoding | null = null;

    await parseBookFileStream(path, name, {
      onEncoding: value => {
        encoding = value;
      },
      onTextChunk: chunk => parts.push(chunk),
      onChapterSealed: chapter => chapters.push(chapter),
    });

    return { text: parts.join(''), chapters, encoding };
  }

  test('解析 UTF-8 文件并生成章节索引', async () => {
    const text = '第一章 开始\n正文一\n第二章 继续\n正文二';
    const result = await runStream(
      '/mock/books/test.txt',
      '测试书',
      utf8Bytes(text),
    );

    expect(result.encoding).toBe('utf8');
    expect(result.text).toBe(text);
    expect(result.chapters).toHaveLength(2);
    expect(result.chapters[0].title).toBe('第一章 开始');
    expect(result.chapters[1].title).toBe('第二章 继续');
  });

  test('解析 UTF-16LE 文件并去除 BOM', async () => {
    const text = '第一章 开始\n正文';
    const result = await runStream(
      '/mock/books/utf16.txt',
      'UTF16 测试',
      utf16leBytes(text),
    );

    expect(result.encoding).toBe('utf16le');
    expect(result.text).toBe(text);
    expect(result.chapters).toHaveLength(1);
    expect(result.chapters[0].title).toBe('第一章 开始');
  });

  test('解析 GBK 文件并正确解码', async () => {
    // “中文”的 GBK 字节
    const result = await runStream(
      '/mock/books/gbk.txt',
      'GBK 测试',
      new Uint8Array([0xd6, 0xd0, 0xce, 0xc4]),
    );

    expect(result.encoding).toBe('gb18030');
    expect(result.text).toBe('中文');
    expect(result.chapters).toHaveLength(1);
    expect(result.chapters[0].title).toBe('GBK 测试');
  });
});

describe('createChapterScanner', () => {
  test('逐字符喂入与一次性构建结果一致', () => {
    const text = '开篇内容\n第一章 开始\n正文一\n第二章 继续\n正文二';
    const expected = buildChapterIndex(text, '测试书');
    const scanner = createChapterScanner('测试书');

    // 逐字符喂入，覆盖标题行被切在块边界的情况
    const sealed = [];
    for (const char of text) {
      sealed.push(...scanner.push(char));
    }
    sealed.push(...scanner.finish());

    expect(sealed).toEqual(expected);
  });

  test('没有遇到下一章标题时不提前产出章节', () => {
    const scanner = createChapterScanner('测试书');

    // 正在解码的末章不入库，只留待 finish 封章
    expect(scanner.push('第一章 开始\n正文')).toEqual([]);
    expect(scanner.finish()).toEqual([
      { title: '第一章 开始', start: 0, contentStart: 7, end: 9 },
    ]);
  });

  test('空文本兜底一章', () => {
    const scanner = createChapterScanner('测试书');

    expect(scanner.push('')).toEqual([]);
    expect(scanner.finish()).toEqual([
      { title: '测试书', start: 0, contentStart: 0, end: 0 },
    ]);
  });
});

describe('parseBookFileStream', () => {
  beforeEach(() => {
    mockedFs.read.mockReset();
    mockedFs.stat.mockReset();
  });

  test('同时回调文本块与章节，字节区间与派生正文一致', async () => {
    const text = '第一章 开始\n正文一\n第二章 继续\n正文二';
    const bytes = utf8Bytes(text);

    mockedFs.stat.mockResolvedValue({
      filename: 'stream.txt',
      path: '/mock/books/stream.txt',
      size: bytes.length,
      type: 'file',
      lastModified: 0,
      created: null,
    });
    mockReadBytes(bytes);

    const chunks: string[] = [];
    const sealed: ParsedChapterSpan[] = [];

    await parseBookFileStream('/mock/books/stream.txt', '测试书', {
      onTextChunk: chunk => chunks.push(chunk),
      onChapterSealed: chapter => sealed.push(chapter),
    });

    // 文本块按顺序拼接即为规范化全文
    expect(chunks.join('')).toBe(text);
    expect(sealed).toHaveLength(2);

    const encoder = new TextEncoder();
    sealed.forEach(chapter => {
      // 字节区间必须对应派生正文中本章的 UTF-8 字节范围
      expect(chapter.cacheStart).toBe(
        encoder.encode(text.slice(0, chapter.start)).length,
      );
      expect(chapter.cacheEnd).toBe(
        encoder.encode(text.slice(0, chapter.end)).length,
      );
    });
  });

  test('外部取消时立刻中断并抛出 ParseCancelledError', async () => {
    const bytes = utf8Bytes('第一章\n正文');

    mockedFs.stat.mockResolvedValue({
      filename: 'cancel.txt',
      path: '/mock/books/cancel.txt',
      size: bytes.length,
      type: 'file',
      lastModified: 0,
      created: null,
    });
    mockReadBytes(bytes);

    await expect(
      parseBookFileStream('/mock/books/cancel.txt', '测试书', {}, {
        isCancelled: () => true,
      }),
    ).rejects.toBeInstanceOf(ParseCancelledError);
  });
});
