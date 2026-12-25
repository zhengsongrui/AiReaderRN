/**
 * 听书播放器单元测试
 *
 * 覆盖：状态初始与位置推进、读完自动下一句并在书末退出、暂停保留位置与继续重读、
 *       点句打断并从新句开始、章末自动跳下一章、解析中章末等待下一章封章、
 *       缺章 / 非法起始章不卡死在听书态、读章与朗读失败统一退出并通知错误。
 */

import { getBookParseState, subscribeBookParse } from '../src/services/common/bookParseStore';
import { getListenSettings } from '../src/services/common/listenSettings';
import { DEFAULT_LISTEN_SETTINGS } from '../src/services/common/listenSettings.constants';
import { clearChapterLayoutCache } from '../src/services/reader/chapterLayoutCache';
import { readChapterText } from '../src/services/reader/chapterReader';
import {
  getListenPlayerState,
  pauseListen,
  playFrom,
  resumeListen,
  startListen,
  stopListen,
  subscribeListenError,
} from '../src/services/reader/listen/listenPlayer';
import {
  isTtsCancelled,
  pauseTts,
  prefetchText,
  prepareTts,
  resumeTts,
  speakText,
  stopTts,
} from '../src/services/reader/tts/ttsClient';
import type { ShelfBook } from '../src/types/book.types';
import type {
  BookParseState,
  ParsedChapterSpan,
} from '../src/types/parse.types';

jest.mock('../src/services/common/bookParseStore', () => ({
  getBookParseState: jest.fn(),
  subscribeBookParse: jest.fn(),
}));

jest.mock('../src/services/reader/chapterReader', () => ({
  readChapterText: jest.fn(),
}));

jest.mock('../src/services/common/listenSettings', () => {
  const actual = jest.requireActual('../src/services/common/listenSettings');
  const constants = jest.requireActual(
    '../src/services/common/listenSettings.constants',
  );
  return {
    ...actual,
    getListenSettings: jest.fn(() => constants.DEFAULT_LISTEN_SETTINGS),
  };
});

jest.mock('../src/services/reader/tts/ttsClient', () => ({
  speakText: jest.fn(),
  stopTts: jest.fn(),
  isTtsCancelled: jest.fn(),
  prefetchText: jest.fn(),
  prepareTts: jest.fn(async () => {}),
  pauseTts: jest.fn(async () => false),
  resumeTts: jest.fn(async () => false),
}));

const mockedGetBookParseState = getBookParseState as jest.Mock;
const mockedSubscribeBookParse = subscribeBookParse as jest.Mock;
const mockedGetListenSettings = getListenSettings as jest.Mock;
const mockedReadChapterText = readChapterText as jest.Mock;
const mockedSpeakText = speakText as jest.Mock;
const mockedStopTts = stopTts as jest.Mock;
const mockedIsTtsCancelled = isTtsCancelled as jest.Mock;
const mockedPrefetchText = prefetchText as jest.Mock;
const mockedPrepareTts = prepareTts as jest.Mock;
const mockedPauseTts = pauseTts as jest.Mock;
const mockedResumeTts = resumeTts as jest.Mock;

/** 测试书籍 */
const BOOK: ShelfBook = {
  id: '/mock/documents/books/test.txt',
  name: '测试书',
  sizeText: '1 KB',
};

/** 句子上下文断言用：bookKey 由 BOOK.id 推导（/mock/documents/books/test.txt → test） */
function speakContext(chapterStart: number, sentenceIndex: number) {
  return { bookKey: 'test', chapterStart, sentenceIndex };
}

/** 第一章：起点 0 */
const CHAPTER_1: ParsedChapterSpan = {
  title: '第一章',
  start: 0,
  contentStart: 4,
  end: 10,
  cacheStart: 0,
  cacheEnd: 12,
};

/** 第二章：起点 100 */
const CHAPTER_2: ParsedChapterSpan = {
  title: '第二章',
  start: 100,
  contentStart: 104,
  end: 110,
  cacheStart: 12,
  cacheEnd: 24,
};

/** 第三章：起点 200 */
const CHAPTER_3: ParsedChapterSpan = {
  title: '第三章',
  start: 200,
  contentStart: 204,
  end: 210,
  cacheStart: 24,
  cacheEnd: 36,
};

/** 解析状态表：按书 id 保存当前挂载的解析状态 */
let parseStates: Map<string, BookParseState>;
/** 目录订阅回调：按书 id 保存 */
let parseListeners: Map<string, Set<() => void>>;

/** 可手动结算的异步任务 */
type Deferred<T> = {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
};

/** 创建一个可手动 resolve / reject 的 Promise */
function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** 等待当前微任务队列与宏任务落地 */
async function flush(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
  await Promise.resolve();
}

/** 设置某本书的解析状态，并通知所有目录订阅者 */
function setParseState(bookId: string, next: BookParseState): void {
  parseStates.set(bookId, next);
  parseListeners.get(bookId)?.forEach(listener => listener());
}

beforeEach(() => {
  jest.clearAllMocks();
  parseStates = new Map();
  parseListeners = new Map();
  mockedGetListenSettings.mockReturnValue(DEFAULT_LISTEN_SETTINGS);
  mockedPrefetchText.mockReset();
  mockedPrepareTts.mockReset().mockResolvedValue(undefined);
  mockedPauseTts.mockReset().mockResolvedValue(false);
  mockedResumeTts.mockReset().mockResolvedValue(false);

  mockedGetBookParseState.mockImplementation(
    (bookId: string) =>
      parseStates.get(bookId) ?? {
        status: 'idle',
        progress: 0,
        chapters: [],
      },
  );
  mockedSubscribeBookParse.mockImplementation(
    (bookId: string, listener: () => void) => {
      let listeners = parseListeners.get(bookId);
      if (!listeners) {
        listeners = new Set();
        parseListeners.set(bookId, listeners);
      }
      listeners.add(listener);
      return () => {
        listeners?.delete(listener);
      };
    },
  );
  mockedReadChapterText.mockResolvedValue('第一句。第二句。');
  mockedSpeakText.mockResolvedValue(undefined);
  mockedStopTts.mockResolvedValue(undefined);
  mockedIsTtsCancelled.mockImplementation(
    (error: unknown) =>
      (error as { code?: string } | null)?.code === 'cancelled',
  );
  clearChapterLayoutCache();
  stopListen();
});

afterEach(() => {
  stopListen();
  clearChapterLayoutCache();
});

test('读完一句自动读下一句，全书读完自动退出听书模式', async () => {
  setParseState(BOOK.id, {
    status: 'ready',
    progress: 1,
    chapters: [CHAPTER_1, CHAPTER_2],
  });
  mockedReadChapterText.mockImplementation(
    async (_book: ShelfBook, chapter: ParsedChapterSpan) =>
      chapter.start === CHAPTER_1.start ? '第一句。第二句。' : '第二章第一句。',
  );

  startListen(BOOK, CHAPTER_1.start, 0);
  // 先亮后读：进入即更新位置
  expect(getListenPlayerState()).toEqual({
    listening: true,
    paused: false,
    position: { chapterStart: CHAPTER_1.start, sentenceIndex: 0 },
  });

  await flush();

  expect(mockedSpeakText.mock.calls.map(call => call[0])).toEqual([
    '第一句。',
    '第二句。',
    '第二章第一句。',
  ]);
  expect(getListenPlayerState()).toEqual({
    listening: false,
    paused: false,
    position: null,
  });
});

test('暂停保留位置，继续后从保留句重新开始连播', async () => {
  setParseState(BOOK.id, {
    status: 'ready',
    progress: 1,
    chapters: [CHAPTER_1],
  });
  mockedReadChapterText.mockResolvedValue('第一句。第二句。');

  const speakQueue: Deferred<void>[] = [];
  mockedSpeakText.mockImplementation(() => {
    const deferred = createDeferred<void>();
    speakQueue.push(deferred);
    return deferred.promise;
  });

  startListen(BOOK, CHAPTER_1.start, 0);
  await flush();
  expect(mockedSpeakText).toHaveBeenCalledTimes(1);
  expect(mockedSpeakText).toHaveBeenLastCalledWith(
    '第一句。',
    '第二句。',
    speakContext(0, 0),
  );

  mockedStopTts.mockClear();
  pauseListen();
  expect(getListenPlayerState()).toEqual({
    listening: true,
    paused: true,
    position: { chapterStart: CHAPTER_1.start, sentenceIndex: 0 },
  });
  // 引擎不支持暂停：异步回退为停止当前句
  await flush();
  expect(mockedStopTts).toHaveBeenCalled();

  // 旧请求以 cancelled 结算，循环静默退出，状态保持暂停
  speakQueue[0].reject({ code: 'cancelled' });
  await flush();
  expect(mockedSpeakText).toHaveBeenCalledTimes(1);
  expect(getListenPlayerState().paused).toBe(true);

  resumeListen();
  expect(getListenPlayerState().paused).toBe(false);
  await flush();
  expect(mockedSpeakText).toHaveBeenCalledTimes(2);
  expect(mockedSpeakText).toHaveBeenLastCalledWith(
    '第一句。',
    '第二句。',
    speakContext(0, 0),
  );

  // 结束时结算挂起的请求，避免遗留 Promise
  speakQueue[1].reject({ code: 'cancelled' });
  await flush();
});

test('听书模式下点句打断并从该句重新连播', async () => {
  setParseState(BOOK.id, {
    status: 'ready',
    progress: 1,
    chapters: [CHAPTER_1],
  });
  mockedReadChapterText.mockResolvedValue('第一句。第二句。');

  const speakQueue: Deferred<void>[] = [];
  mockedSpeakText.mockImplementation(() => {
    const deferred = createDeferred<void>();
    speakQueue.push(deferred);
    return deferred.promise;
  });

  startListen(BOOK, CHAPTER_1.start, 0);
  await flush();
  expect(mockedSpeakText).toHaveBeenLastCalledWith(
    '第一句。',
    '第二句。',
    speakContext(0, 0),
  );

  playFrom(CHAPTER_1.start, 1);
  expect(getListenPlayerState().position).toEqual({
    chapterStart: CHAPTER_1.start,
    sentenceIndex: 1,
  });
  speakQueue[0].reject({ code: 'cancelled' });
  await flush();
  expect(mockedSpeakText).toHaveBeenCalledTimes(2);
  expect(mockedSpeakText).toHaveBeenLastCalledWith(
    '第二句。',
    undefined,
    speakContext(0, 1),
  );

  speakQueue[1].reject({ code: 'cancelled' });
  await flush();
});

test('解析中章末读完时等待下一章封章，不提前退出听书模式', async () => {
  setParseState(BOOK.id, {
    status: 'parsing',
    progress: 0.5,
    chapters: [CHAPTER_1],
  });
  mockedReadChapterText.mockImplementation(
    async (_book: ShelfBook, chapter: ParsedChapterSpan) =>
      chapter.start === CHAPTER_1.start ? '甲。' : '乙。',
  );

  startListen(BOOK, CHAPTER_1.start, 0);
  await flush();

  // 第一章读完但解析中，应等待而不是退出
  expect(mockedSpeakText.mock.calls.map(call => call[0])).toEqual(['甲。']);
  expect(getListenPlayerState().listening).toBe(true);

  // 下一章封章并解析完成：继续读下一章，最后自动退出
  setParseState(BOOK.id, {
    status: 'ready',
    progress: 1,
    chapters: [CHAPTER_1, CHAPTER_2],
  });
  await flush();

  expect(mockedSpeakText.mock.calls.map(call => call[0])).toEqual([
    '甲。',
    '乙。',
  ]);
  expect(getListenPlayerState()).toEqual({
    listening: false,
    paused: false,
    position: null,
  });
});

test('起始章非法或缺章时不会卡在听书态', async () => {
  setParseState(BOOK.id, {
    status: 'ready',
    progress: 1,
    chapters: [CHAPTER_1],
  });

  startListen(BOOK, -1, 0);
  expect(getListenPlayerState().listening).toBe(false);
  expect(mockedSpeakText).not.toHaveBeenCalled();

  startListen(BOOK, 999, 0);
  await flush();
  expect(getListenPlayerState()).toEqual({
    listening: false,
    paused: false,
    position: null,
  });
  expect(mockedSpeakText).not.toHaveBeenCalled();
});

test('读章失败与朗读失败都退出听书态并通知 UI 错误文案', async () => {
  const errors: string[] = [];
  const unsubscribe = subscribeListenError(info => errors.push(info.message));
  setParseState(BOOK.id, {
    status: 'ready',
    progress: 1,
    chapters: [CHAPTER_1],
  });

  mockedReadChapterText.mockRejectedValueOnce(new Error('章节正文读取失败'));
  startListen(BOOK, CHAPTER_1.start, 0);
  await flush();
  expect(getListenPlayerState().listening).toBe(false);
  expect(errors).toEqual(['章节正文读取失败']);

  mockedReadChapterText.mockResolvedValue('第一句。');
  mockedSpeakText.mockRejectedValueOnce(new Error('系统朗读不可用'));
  startListen(BOOK, CHAPTER_1.start, 0);
  await flush();
  expect(getListenPlayerState().listening).toBe(false);
  expect(errors).toEqual(['章节正文读取失败', '系统朗读不可用']);

  unsubscribe();
});

test('CloneTTS 播放时按窗口连续预取同章与下一章句子，窗口随播放滑动', async () => {
  mockedGetListenSettings.mockReturnValue({
    ...DEFAULT_LISTEN_SETTINGS,
    engineId: 'clonetts',
    clonePrefetchCount: 2,
  });
  setParseState(BOOK.id, {
    status: 'ready',
    progress: 1,
    chapters: [CHAPTER_1, CHAPTER_2],
  });
  mockedReadChapterText.mockImplementation(
    async (_book: ShelfBook, chapter: ParsedChapterSpan) =>
      chapter.start === CHAPTER_1.start ? '甲。' : '乙。丙。',
  );
  const speakQueue: Deferred<void>[] = [];
  mockedSpeakText.mockImplementation(() => {
    const deferred = createDeferred<void>();
    speakQueue.push(deferred);
    return deferred.promise;
  });

  startListen(BOOK, CHAPTER_1.start, 0);
  await flush();
  // 当前句是第一章唯一句：窗口跨章取下一章前 2 句
  expect(mockedPrefetchText.mock.calls.map(call => call[0])).toEqual([
    '乙。',
    '丙。',
  ]);
  expect(mockedPrepareTts).toHaveBeenCalled();

  // 读完第一句进入下一章第 0 句：窗口滑动为下一章第 1 句
  speakQueue[0].resolve(undefined);
  await flush();
  expect(mockedSpeakText).toHaveBeenLastCalledWith(
    '乙。',
    '丙。',
    speakContext(100, 0),
  );
  expect(mockedPrefetchText).toHaveBeenLastCalledWith('丙。');

  // 读完书末句子后自动退出，且不再越界预取
  speakQueue[1].resolve(undefined);
  await flush();
  expect(mockedSpeakText).toHaveBeenLastCalledWith(
    '丙。',
    undefined,
    speakContext(100, 1),
  );
  speakQueue[2].resolve(undefined);
  await flush();
  expect(getListenPlayerState().listening).toBe(false);
});

test('预取窗口遇到空章会跳过并继续向后取句子', async () => {
  mockedGetListenSettings.mockReturnValue({
    ...DEFAULT_LISTEN_SETTINGS,
    engineId: 'clonetts',
    clonePrefetchCount: 1,
  });
  setParseState(BOOK.id, {
    status: 'ready',
    progress: 1,
    chapters: [CHAPTER_1, CHAPTER_2, CHAPTER_3],
  });
  mockedReadChapterText.mockImplementation(
    async (_book: ShelfBook, chapter: ParsedChapterSpan) => {
      if (chapter.start === CHAPTER_1.start) {
        return '甲。';
      }
      if (chapter.start === CHAPTER_2.start) {
        return '';
      }
      return '丙。';
    },
  );
  const speakQueue: Deferred<void>[] = [];
  mockedSpeakText.mockImplementation(() => {
    const deferred = createDeferred<void>();
    speakQueue.push(deferred);
    return deferred.promise;
  });

  startListen(BOOK, CHAPTER_1.start, 0);
  await flush();
  expect(mockedPrefetchText.mock.calls.map(call => call[0])).toEqual(['丙。']);

  stopListen();
  speakQueue[0].reject({ code: 'cancelled' });
  await flush();
});

test('预取窗口在下一章未封章时等待，封章后继续预取', async () => {
  mockedGetListenSettings.mockReturnValue({
    ...DEFAULT_LISTEN_SETTINGS,
    engineId: 'clonetts',
    clonePrefetchCount: 1,
  });
  setParseState(BOOK.id, {
    status: 'parsing',
    progress: 0.5,
    chapters: [CHAPTER_1],
  });
  mockedReadChapterText.mockImplementation(
    async (_book: ShelfBook, chapter: ParsedChapterSpan) =>
      chapter.start === CHAPTER_1.start ? '甲。' : '乙。',
  );
  const speakQueue: Deferred<void>[] = [];
  mockedSpeakText.mockImplementation(() => {
    const deferred = createDeferred<void>();
    speakQueue.push(deferred);
    return deferred.promise;
  });

  startListen(BOOK, CHAPTER_1.start, 0);
  await flush();
  expect(mockedPrefetchText).not.toHaveBeenCalled();

  // 下一章封章后预取窗口继续取下一章第一句
  setParseState(BOOK.id, {
    status: 'ready',
    progress: 1,
    chapters: [CHAPTER_1, CHAPTER_2],
  });
  await flush();
  expect(mockedPrefetchText.mock.calls.map(call => call[0])).toEqual(['乙。']);

  stopListen();
  speakQueue[0].reject({ code: 'cancelled' });
  await flush();
});

test('暂停后旧预取等待任务放弃，封章也不再预取', async () => {
  mockedGetListenSettings.mockReturnValue({
    ...DEFAULT_LISTEN_SETTINGS,
    engineId: 'clonetts',
    clonePrefetchCount: 1,
  });
  setParseState(BOOK.id, {
    status: 'parsing',
    progress: 0.5,
    chapters: [CHAPTER_1],
  });
  mockedReadChapterText.mockImplementation(
    async (_book: ShelfBook, chapter: ParsedChapterSpan) =>
      chapter.start === CHAPTER_1.start ? '甲。' : '乙。',
  );
  const speakQueue: Deferred<void>[] = [];
  mockedSpeakText.mockImplementation(() => {
    const deferred = createDeferred<void>();
    speakQueue.push(deferred);
    return deferred.promise;
  });

  startListen(BOOK, CHAPTER_1.start, 0);
  await flush();
  expect(mockedPrefetchText).not.toHaveBeenCalled();

  pauseListen();
  setParseState(BOOK.id, {
    status: 'ready',
    progress: 1,
    chapters: [CHAPTER_1, CHAPTER_2],
  });
  await flush();
  expect(mockedPrefetchText).not.toHaveBeenCalled();

  speakQueue[0].reject({ code: 'cancelled' });
  await flush();
});

test('支持暂停的引擎继续时接续当前句，不重新朗读当前句', async () => {
  setParseState(BOOK.id, {
    status: 'ready',
    progress: 1,
    chapters: [CHAPTER_1],
  });
  mockedReadChapterText.mockResolvedValue('第一句。第二句。');

  const speakQueue: Deferred<void>[] = [];
  mockedSpeakText.mockImplementation(() => {
    const deferred = createDeferred<void>();
    speakQueue.push(deferred);
    return deferred.promise;
  });

  startListen(BOOK, CHAPTER_1.start, 0);
  await flush();
  expect(mockedSpeakText).toHaveBeenCalledTimes(1);

  mockedStopTts.mockClear();
  mockedPauseTts.mockResolvedValueOnce(true);
  pauseListen();
  await flush();
  expect(getListenPlayerState().paused).toBe(true);
  // 引擎暂停成功：不停止发声，保留挂起的当前句
  expect(mockedStopTts).not.toHaveBeenCalled();

  mockedResumeTts.mockResolvedValueOnce(true);
  resumeListen();
  await flush();
  expect(getListenPlayerState().paused).toBe(false);
  expect(mockedResumeTts).toHaveBeenCalledTimes(1);
  // 不重读当前句：仍只有最初那次 speakText
  expect(mockedSpeakText).toHaveBeenCalledTimes(1);

  // 当前句播完后继续下一句
  speakQueue[0].resolve(undefined);
  await flush();
  expect(mockedSpeakText).toHaveBeenCalledTimes(2);
  expect(mockedSpeakText).toHaveBeenLastCalledWith(
    '第二句。',
    undefined,
    speakContext(0, 1),
  );

  speakQueue[1].reject({ code: 'cancelled' });
  await flush();
});

test('可续播暂停后若恢复失败则从头重读当前句', async () => {
  setParseState(BOOK.id, {
    status: 'ready',
    progress: 1,
    chapters: [CHAPTER_1],
  });
  mockedReadChapterText.mockResolvedValue('第一句。第二句。');

  const speakQueue: Deferred<void>[] = [];
  mockedSpeakText.mockImplementation(() => {
    const deferred = createDeferred<void>();
    speakQueue.push(deferred);
    return deferred.promise;
  });

  startListen(BOOK, CHAPTER_1.start, 0);
  await flush();

  mockedPauseTts.mockResolvedValueOnce(true);
  pauseListen();
  await flush();

  mockedResumeTts.mockResolvedValueOnce(false);
  resumeListen();
  // 恢复失败：从保留的位置重新朗读当前句
  speakQueue[0].reject({ code: 'cancelled' });
  await flush();
  expect(mockedSpeakText).toHaveBeenCalledTimes(2);
  expect(mockedSpeakText).toHaveBeenLastCalledWith(
    '第一句。',
    '第二句。',
    speakContext(0, 0),
  );
  expect(getListenPlayerState()).toEqual({
    listening: true,
    paused: false,
    position: { chapterStart: CHAPTER_1.start, sentenceIndex: 0 },
  });

  speakQueue[1].reject({ code: 'cancelled' });
  await flush();
});

test('全书读完后预取窗口不越界，最多只预取实际存在的后续句', async () => {
  mockedGetListenSettings.mockReturnValue({
    ...DEFAULT_LISTEN_SETTINGS,
    engineId: 'clonetts',
    clonePrefetchCount: 5,
  });
  setParseState(BOOK.id, {
    status: 'ready',
    progress: 1,
    chapters: [CHAPTER_1],
  });
  mockedReadChapterText.mockResolvedValue('第一句。第二句。');
  const speakQueue: Deferred<void>[] = [];
  mockedSpeakText.mockImplementation(() => {
    const deferred = createDeferred<void>();
    speakQueue.push(deferred);
    return deferred.promise;
  });

  startListen(BOOK, CHAPTER_1.start, 0);
  await flush();
  expect(mockedPrefetchText.mock.calls.map(call => call[0])).toEqual([
    '第二句。',
  ]);

  stopListen();
  speakQueue[0].reject({ code: 'cancelled' });
  await flush();
});
