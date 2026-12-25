/**
 * 音频下载队列单元测试
 *
 * 覆盖：整章串行下载与写库、跳过已下载与 force 重新生成（扩展名变化删旧文件）、
 *       全部暂停 / 全部继续、终止下载清空队列并清理 .part、失败标记与重试。
 */

import ReactNativeBlobUtil, { fs } from 'react-native-blob-util';

import {
  findSentenceDownload,
  listBookDownloads,
  upsertAudioDownload,
} from '../src/db/audioDownloadRepo';
import {
  abortAll,
  enqueueChapter,
  enqueueSentences,
  getAudioQueueSnapshot,
  pauseAll,
  resumeAll,
  retrySentence,
} from '../src/services/audio/audioDownloadQueue';
import { loadChapterLayout } from '../src/services/reader/chapterLayoutCache';
import type { ShelfBook } from '../src/types/book.types';
import type { ParsedChapterSpan } from '../src/types/parse.types';

jest.mock('../src/db/audioDownloadRepo', () => ({
  listBookDownloads: jest.fn(async () => []),
  findSentenceDownload: jest.fn(async () => null),
  upsertAudioDownload: jest.fn(async () => {}),
}));

jest.mock('../src/services/reader/chapterLayoutCache', () => ({
  loadChapterLayout: jest.fn(),
}));

const mockedConfig = ReactNativeBlobUtil.config as jest.Mock;
const mockedFs = fs as unknown as {
  exists: jest.Mock;
  mkdir: jest.Mock;
  unlink: jest.Mock;
  mv: jest.Mock;
  stat: jest.Mock;
};
const mockedListDownloads = listBookDownloads as jest.Mock;
const mockedFindSentence = findSentenceDownload as jest.Mock;
const mockedUpsert = upsertAudioDownload as jest.Mock;
const mockedLoadLayout = loadChapterLayout as jest.Mock;

/** 测试书籍：bookKey 由文件名推导为 test */
const BOOK: ShelfBook = {
  id: '/mock/documents/books/test.txt',
  name: '测试书',
  sizeText: '1 KB',
};

/** 测试章节：起点 0 */
const CHAPTER: ParsedChapterSpan = {
  title: '第一章',
  start: 0,
  contentStart: 4,
  end: 10,
  cacheStart: 0,
  cacheEnd: 12,
};

/** 两句话的章节排版 */
const LAYOUT = [{ sentences: ['甲。', '乙。'] }];

/** 已下载记录（用于跳过与重新生成用例） */
const RECORD = {
  bookKey: 'test',
  chapterStart: 0,
  sentenceIndex: 0,
  extension: '.mp3',
  engineId: 'emotiontts',
  fileSize: 99,
  createdAt: 1,
};

/** 等待条件成立：轮询微任务与定时器，避免依赖固定次数的 flush */
async function waitFor(predicate: () => boolean): Promise<void> {
  for (let index = 0; index < 200; index += 1) {
    if (predicate()) {
      return;
    }
    await Promise.resolve();
    await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
  }
  throw new Error('等待条件超时');
}

/** 构造一个被取消时会以 CanceledFetchError 结算的假下载任务 */
function createPendingTask() {
  let rejectTask: (reason: unknown) => void = () => {};
  const promise = new Promise<{ respInfo: { status: number } }>(
    (_resolve, reject) => {
      rejectTask = reject;
    },
  );
  return Object.assign(promise, {
    cancel: jest.fn(() => {
      const error = new Error('canceled');
      error.name = 'CanceledFetchError';
      rejectTask(error);
      return Promise.resolve();
    }),
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  abortAll();
  mockedListDownloads.mockResolvedValue([]);
  mockedFindSentence.mockResolvedValue(null);
  mockedUpsert.mockResolvedValue(undefined);
  mockedLoadLayout.mockResolvedValue(LAYOUT);
  mockedFs.exists.mockResolvedValue(false);
  mockedFs.mkdir.mockResolvedValue(undefined);
  mockedFs.unlink.mockResolvedValue(undefined);
  mockedFs.mv.mockResolvedValue(undefined);
  mockedFs.stat.mockResolvedValue({ size: 128 });
  mockedConfig.mockReturnValue({
    fetch: jest.fn(async () => ({ respInfo: { status: 200 } })),
  });
});

afterEach(() => {
  abortAll();
});

test('入队整章：逐句串行下载、写库并推进修订号', async () => {
  const revisionBefore = getAudioQueueSnapshot().revision;

  await enqueueChapter(BOOK, CHAPTER);
  await waitFor(() => mockedUpsert.mock.calls.length === 2);

  expect(mockedUpsert).toHaveBeenNthCalledWith(
    1,
    expect.objectContaining({
      bookKey: 'test',
      chapterStart: 0,
      sentenceIndex: 0,
      extension: '.wav',
      engineId: 'clonetts',
      fileSize: 128,
    }),
  );
  expect(mockedUpsert).toHaveBeenNthCalledWith(
    2,
    expect.objectContaining({ sentenceIndex: 1 }),
  );
  // 先写 .part，再重命名为正式文件名
  expect(mockedConfig).toHaveBeenCalledWith({
    path: '/mock/documents/audio/test/0_0.part',
  });
  expect(mockedFs.mv).toHaveBeenCalledWith(
    '/mock/documents/audio/test/0_0.part',
    '/mock/documents/audio/test/0_0.wav',
  );
  expect(getAudioQueueSnapshot().revision).toBe(revisionBefore + 2);
  expect(getAudioQueueSnapshot().items).toHaveLength(0);
});

test('已下载句默认跳过，force 重新生成时覆盖记录并删除旧扩展名文件', async () => {
  mockedListDownloads.mockResolvedValue([RECORD]);

  await enqueueChapter(BOOK, CHAPTER);
  await waitFor(() => mockedUpsert.mock.calls.length === 1);
  expect(mockedUpsert.mock.calls[0][0].sentenceIndex).toBe(1);

  // 重新生成第 0 句：当前下载引擎为 CloneTTS（.wav），旧文件为 .mp3 需要清理
  mockedUpsert.mockClear();
  mockedFs.unlink.mockClear();
  mockedFindSentence.mockResolvedValue(RECORD);
  await enqueueSentences(BOOK, CHAPTER, [0], { force: true });
  await waitFor(() => mockedUpsert.mock.calls.length === 1);

  expect(mockedUpsert.mock.calls[0][0]).toMatchObject({
    sentenceIndex: 0,
    extension: '.wav',
    engineId: 'clonetts',
  });
  expect(mockedFs.unlink).toHaveBeenCalledWith(
    '/mock/documents/audio/test/0_0.mp3',
  );
});

test('全部暂停作废在途请求，全部继续后重新排队并完成下载', async () => {
  let fetchCount = 0;
  let firstCancel: jest.Mock = jest.fn();
  /** 第一句的请求是否已发出：等它发出后再暂停，确保取消的是在途任务 */
  let firstFetchStarted = false;
  mockedConfig.mockImplementation(() => ({
    fetch: jest.fn(() => {
      fetchCount += 1;
      if (fetchCount === 1) {
        const task = createPendingTask();
        firstCancel = task.cancel;
        firstFetchStarted = true;
        return task;
      }
      return Promise.resolve({ respInfo: { status: 200 } });
    }),
  }));

  await enqueueChapter(BOOK, CHAPTER);
  await waitFor(() => firstFetchStarted);
  expect(getAudioQueueSnapshot().counts).toEqual({
    queued: 1,
    downloading: 1,
    paused: 0,
    failed: 0,
  });

  pauseAll();
  expect(getAudioQueueSnapshot().counts).toEqual({
    queued: 0,
    downloading: 0,
    paused: 2,
    failed: 0,
  });
  expect(firstCancel).toHaveBeenCalled();
  await waitFor(() =>
    mockedFs.unlink.mock.calls.some(call =>
      String(call[0]).endsWith('0_0.part'),
    ),
  );

  resumeAll();
  await waitFor(() => mockedUpsert.mock.calls.length === 2);
  expect(getAudioQueueSnapshot().items).toHaveLength(0);
  expect(mockedUpsert).toHaveBeenCalledTimes(2);
});

test('终止下载清空队列并清理临时文件，不写库', async () => {
  let cancelTask: jest.Mock = jest.fn();
  /** 请求已发出：确保终止时取消的是在途任务 */
  let fetchStarted = false;
  mockedConfig.mockReturnValue({
    fetch: jest.fn(() => {
      const task = createPendingTask();
      cancelTask = task.cancel;
      fetchStarted = true;
      return task;
    }),
  });

  await enqueueChapter(BOOK, CHAPTER);
  await waitFor(() => fetchStarted);

  abortAll();
  expect(getAudioQueueSnapshot().items).toEqual([]);
  expect(getAudioQueueSnapshot().counts).toEqual({
    queued: 0,
    downloading: 0,
    paused: 0,
    failed: 0,
  });
  expect(cancelTask).toHaveBeenCalled();
  await waitFor(() =>
    mockedFs.unlink.mock.calls.some(call =>
      String(call[0]).endsWith('0_0.part'),
    ),
  );
  expect(mockedUpsert).not.toHaveBeenCalled();
});

test('下载失败标记 failed，重试成功后写库并移出队列', async () => {
  mockedConfig.mockReturnValueOnce({
    fetch: jest.fn(async () => ({ respInfo: { status: 500 } })),
  });

  await enqueueSentences(BOOK, CHAPTER, [0]);
  await waitFor(() => getAudioQueueSnapshot().counts.failed === 1);

  const failed = getAudioQueueSnapshot().items[0];
  expect(failed).toMatchObject({ sentenceIndex: 0, state: 'failed' });
  expect(failed.error).toContain('HTTP 500');

  // 重试：服务恢复后完成下载
  retrySentence(BOOK.id, 0, 0);
  await waitFor(() => mockedUpsert.mock.calls.length === 1);
  expect(getAudioQueueSnapshot().items).toHaveLength(0);
});

test('重复入队同一句不会产生重复任务', async () => {
  await enqueueSentences(BOOK, CHAPTER, [0]);
  await enqueueSentences(BOOK, CHAPTER, [0]);
  await waitFor(() => mockedUpsert.mock.calls.length === 1);
  // 只有一次任务：写库一次、重命名一次
  await new Promise<void>(resolve => setTimeout(() => resolve(), 10));
  expect(mockedUpsert).toHaveBeenCalledTimes(1);
  expect(mockedFs.mv).toHaveBeenCalledTimes(1);
});
