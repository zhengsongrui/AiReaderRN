/**
 * CloneTTS 引擎单元测试
 *
 * 覆盖：缓存命中直接播放、请求地址与参数、预取去重与共享下载、预取串行队列与插队、
 *       HTTP/网络错误映射、播放错误归一、stop 取消在途下载与播放、缓存文件清理。
 */

import { NativeModules } from 'react-native';
import ReactNativeBlobUtil, { fs } from 'react-native-blob-util';

import { getListenSettings } from '../src/services/common/listenSettings';
import { createCloneTtsEngine } from '../src/services/reader/tts/engines/cloneTtsEngine';
import type { ListenSettings } from '../src/types/tts.types';

jest.mock('../src/services/common/listenSettings', () => {
  const actual = jest.requireActual('../src/services/common/listenSettings');
  return {
    ...actual,
    getListenSettings: jest.fn(),
  };
});

const mockedGetListenSettings = getListenSettings as jest.Mock;
const mockedConfig = ReactNativeBlobUtil.config as jest.Mock;
const mockedExists = fs.exists as jest.Mock;
const mockedMkdir = fs.mkdir as jest.Mock;
const mockedLs = fs.ls as jest.Mock;
const mockedUnlink = fs.unlink as jest.Mock;

/** 测试用听书设置 */
const SETTINGS: ListenSettings = {
  engineId: 'clonetts',
  systemSpeed: 10,
  cloneBaseUrl: 'http://127.0.0.1:8883/',
  cloneVoice: 'e60043',
  cloneSpeed: 12,
  clonePrefetchCount: 2,
  emotionBaseUrl: 'http://live2d.zhengsongrui.life',
  emotionVoice: '',
  emotionSpeed: 10,
  emotionPrefetchCount: 2,
  emotionAlpha: 0.65,
  emotionMode: 3,
  emotionAudioPrompt: '',
  emotionVector: [0, 0, 0, 0, 0, 0, 0, 1],
  emotionText: '',
  downloadEngineId: 'clonetts',
};

/** 原生播放模块桩 */
const mockPlayer = {
  playFile: jest.fn(async () => {}),
  preloadNext: jest.fn(async () => {}),
  pause: jest.fn(async () => true),
  resume: jest.fn(async () => true),
  stop: jest.fn(async () => {}),
};

/** 等待当前微任务与定时器队列落地 */
async function flush(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockedGetListenSettings.mockReturnValue({ ...SETTINGS });
  mockedExists.mockResolvedValue(false);
  mockedMkdir.mockResolvedValue(undefined);
  mockedLs.mockResolvedValue([]);
  mockedUnlink.mockResolvedValue(undefined);
  mockPlayer.playFile.mockReset().mockResolvedValue(undefined);
  mockPlayer.preloadNext.mockReset().mockResolvedValue(undefined);
  mockPlayer.pause.mockReset().mockResolvedValue(true);
  mockPlayer.resume.mockReset().mockResolvedValue(true);
  mockPlayer.stop.mockReset().mockResolvedValue(undefined);
  mockedConfig.mockReturnValue({
    fetch: jest.fn(async () => ({ respInfo: { status: 200 } })),
  });
  (NativeModules as Record<string, unknown>).TtsPlayer = mockPlayer;
});

afterEach(() => {
  delete (NativeModules as Record<string, unknown>).TtsPlayer;
});

test('缓存命中时直接播放本地文件，不发起下载', async () => {
  mockedExists.mockResolvedValue(true);
  const engine = createCloneTtsEngine();

  await engine.speak('你好。');

  expect(mockedConfig).not.toHaveBeenCalled();
  expect(mockPlayer.playFile).toHaveBeenCalledWith(
    expect.stringMatching(/^\/mock\/cache\/tts\/[0-9a-f]{16}\.wav$/),
  );
});

test('缓存未命中时按配置下载并播放，默认音色不传 voice', async () => {
  const fetch = jest.fn(async () => ({ respInfo: { status: 200 } }));
  mockedConfig.mockReturnValue({ fetch });
  const engine = createCloneTtsEngine();

  await engine.speak('你好。');

  expect(mockedConfig).toHaveBeenCalledWith({
    path: expect.stringMatching(/^\/mock\/cache\/tts\/[0-9a-f]{16}\.wav$/),
  });
  expect(fetch).toHaveBeenCalledWith(
    'GET',
    'http://127.0.0.1:8883/api/tts?text=%E4%BD%A0%E5%A5%BD%E3%80%82&speed=12&voice=e60043',
  );
  expect(mockPlayer.playFile).toHaveBeenCalledTimes(1);

  // 默认音色：不传 voice 参数
  mockedGetListenSettings.mockReturnValue({ ...SETTINGS, cloneVoice: '' });
  await engine.speak('第二句。');
  expect(fetch).toHaveBeenNthCalledWith(
    2,
    'GET',
    'http://127.0.0.1:8883/api/tts?text=%E7%AC%AC%E4%BA%8C%E5%8F%A5%E3%80%82&speed=12',
  );
});

test('预取不播放，相同文本进行中的下载只请求一次且与朗读共享', async () => {
  let resolveFetch: (value: { respInfo: { status: number } }) => void =
    () => {};
  const fetch = jest.fn(
    () =>
      new Promise<{ respInfo: { status: number } }>(resolve => {
        resolveFetch = resolve;
      }),
  );
  mockedConfig.mockReturnValue({ fetch });
  const engine = createCloneTtsEngine();

  engine.prefetch?.('下一句。');
  engine.prefetch?.('下一句。');
  await flush();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(mockPlayer.playFile).not.toHaveBeenCalled();

  // 预取仍在进行时朗读同一文本：共用同一次下载
  const speaking = engine.speak('下一句。');
  resolveFetch({ respInfo: { status: 200 } });
  await speaking;
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(mockPlayer.playFile).toHaveBeenCalledTimes(1);
});

test('HTTP 错误与网络失败都映射为 network 错误', async () => {
  mockedConfig.mockReturnValue({
    fetch: jest.fn(async () => ({ respInfo: { status: 500 } })),
  });
  const engine = createCloneTtsEngine();
  await expect(engine.speak('服务错误。')).rejects.toMatchObject({
    code: 'network',
  });
  expect(mockedUnlink).toHaveBeenCalled();

  mockedConfig.mockReturnValue({
    fetch: jest.fn(async () => {
      throw new Error('connect refused');
    }),
  });
  await expect(engine.speak('网络断开。')).rejects.toMatchObject({
    code: 'network',
  });
});

test('播放失败映射为 engine，cancelled 保持 cancelled', async () => {
  mockedExists.mockResolvedValue(true);
  const engine = createCloneTtsEngine();

  mockPlayer.playFile.mockRejectedValueOnce(new Error('播放器异常'));
  await expect(engine.speak('播放失败。')).rejects.toMatchObject({
    code: 'engine',
    message: '播放器异常',
  });

  mockPlayer.playFile.mockRejectedValueOnce(
    Object.assign(new Error('被停止'), { code: 'cancelled' }),
  );
  await expect(engine.speak('被停止。')).rejects.toMatchObject({
    code: 'cancelled',
  });
});

test('stop 取消在途下载与播放器，旧朗读以 cancelled 结束', async () => {
  let rejectFetch: (reason: unknown) => void = () => {};
  const request = new Promise<{ respInfo: { status: number } }>(
    (_resolve, reject) => {
      rejectFetch = reject;
    },
  ) as Promise<{ respInfo: { status: number } }> & {
    cancel: jest.Mock;
  };
  request.cancel = jest.fn(() => {
    const error = new Error('canceled');
    error.name = 'CanceledFetchError';
    rejectFetch(error);
    return Promise.resolve();
  });
  mockedConfig.mockReturnValue({ fetch: jest.fn(() => request) });
  const engine = createCloneTtsEngine();

  const speaking = engine.speak('取消下载。');
  await flush();
  await engine.stop();

  await expect(speaking).rejects.toMatchObject({ code: 'cancelled' });
  expect(request.cancel).toHaveBeenCalled();
  expect(mockPlayer.stop).toHaveBeenCalled();
});

test('预取完成后登记就绪路径，再次朗读不再检查文件存在', async () => {
  const engine = createCloneTtsEngine();

  engine.prefetch?.('已预取句。');
  await flush();
  mockedExists.mockClear();

  await engine.speak('已预取句。');

  expect(mockedExists).not.toHaveBeenCalled();
  expect(mockPlayer.playFile).toHaveBeenCalledTimes(1);
});

test('朗读时若下一句已就绪则通知原生预加载，未预取则不额外下载', async () => {
  mockedExists.mockResolvedValue(true);
  const engine = createCloneTtsEngine();

  // 下一句命中缓存：登记到就绪集合后再朗读当前句，应通知原生预加载
  engine.prefetch?.('下一句。');
  await flush();
  await engine.speak('当前句。', '下一句。');
  expect(mockPlayer.preloadNext).toHaveBeenCalledTimes(1);
  expect(mockPlayer.preloadNext).toHaveBeenCalledWith(
    expect.stringMatching(/^\/mock\/cache\/tts\/[0-9a-f]{16}\.wav$/),
  );

  // 下一句既未就绪也未在预取：只播当前句，不发起额外请求
  mockPlayer.preloadNext.mockClear();
  mockedConfig.mockClear();
  await engine.speak('当前句。', '未预取的下一句。');
  expect(mockPlayer.preloadNext).not.toHaveBeenCalled();
  expect(mockedConfig).not.toHaveBeenCalled();
});

test('暂停与继续转发到原生播放模块，失败返回 false', async () => {
  const engine = createCloneTtsEngine();

  mockPlayer.pause.mockResolvedValueOnce(true);
  await expect(engine.pause?.()).resolves.toBe(true);
  mockPlayer.pause.mockResolvedValueOnce(false);
  await expect(engine.pause?.()).resolves.toBe(false);

  mockPlayer.resume.mockResolvedValueOnce(true);
  await expect(engine.resume?.()).resolves.toBe(true);
  mockPlayer.resume.mockRejectedValueOnce(new Error('播放器异常'));
  await expect(engine.resume?.()).resolves.toBe(false);
});

test('prepare 首次调用会清理超出上限的最旧缓存', async () => {
  mockedExists.mockResolvedValue(true);
  const files = Array.from({ length: 31 }, (_, index) => ({
    filename: `file-${index}.wav`,
    path: `/mock/cache/tts/file-${index}.wav`,
    size: 100,
    type: 'file' as const,
    lastModified: index,
    created: null,
  }));
  mockedLs.mockResolvedValue(files);
  const engine = createCloneTtsEngine();

  await engine.prepare();
  await flush();

  expect(mockedUnlink).toHaveBeenCalledTimes(1);
  expect(mockedUnlink).toHaveBeenCalledWith('/mock/cache/tts/file-0.wav');
});

/** 可控下载：每次 fetch 返回一个待手动结算的 Promise，并按发出顺序记录地址 */
function createControlledFetch() {
  const resolvers: Array<() => void> = [];
  const urls: string[] = [];
  const fetch = jest.fn((...args: [string, string]) => {
    urls.push(args[1]);
    return new Promise<{ respInfo: { status: number } }>(resolve => {
      resolvers.push(() => resolve({ respInfo: { status: 200 } }));
    });
  });
  return { fetch, resolvers, urls };
}

test('多句预取按 FIFO 串行排队，同一时刻只有一个请求在途', async () => {
  const { fetch, resolvers, urls } = createControlledFetch();
  mockedConfig.mockReturnValue({ fetch });
  const engine = createCloneTtsEngine();

  engine.prefetch?.('第一句。');
  engine.prefetch?.('第二句。');
  engine.prefetch?.('第三句。');
  await flush();
  // 只有队首预取真正发出请求，其余在队列里等下载槽
  expect(fetch).toHaveBeenCalledTimes(1);

  resolvers[0]();
  await flush();
  expect(fetch).toHaveBeenCalledTimes(2);

  resolvers[1]();
  await flush();
  expect(fetch).toHaveBeenCalledTimes(3);

  resolvers[2]();
  await flush();
  // 请求顺序与提交顺序一致
  expect(urls[0]).toContain(encodeURIComponent('第一句。'));
  expect(urls[1]).toContain(encodeURIComponent('第二句。'));
  expect(urls[2]).toContain(encodeURIComponent('第三句。'));
});

test('当前句朗读不等预取队列，前一个预取未结束时也能立即下载并播放', async () => {
  const { fetch, resolvers, urls } = createControlledFetch();
  mockedConfig.mockReturnValue({ fetch });
  const engine = createCloneTtsEngine();

  engine.prefetch?.('第一句。');
  engine.prefetch?.('第二句。');
  engine.prefetch?.('第三句。');
  await flush();
  expect(fetch).toHaveBeenCalledTimes(1);

  // 当前句是紧急请求：不排队，立刻发出第 2 个请求
  const speaking = engine.speak('当前句。');
  await flush();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(urls[1]).toContain(encodeURIComponent('当前句。'));

  // 结算当前句的请求：预取槽仍被第一句占用，排队的预取没有提前发出
  resolvers[1]();
  await speaking;
  expect(mockPlayer.playFile).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledTimes(2);
});

test('朗读命中排队中的预取项时插队立即下载', async () => {
  const { fetch, resolvers, urls } = createControlledFetch();
  mockedConfig.mockReturnValue({ fetch });
  const engine = createCloneTtsEngine();

  engine.prefetch?.('第一句。');
  engine.prefetch?.('第二句。');
  engine.prefetch?.('第三句。');
  await flush();
  expect(fetch).toHaveBeenCalledTimes(1);

  // 第二句还在队列里等待：朗读它应插队，不必等第一句下载结束
  const speaking = engine.speak('第二句。');
  await flush();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(urls[1]).toContain(encodeURIComponent('第二句。'));

  resolvers[1]();
  await speaking;
  expect(mockPlayer.playFile).toHaveBeenCalledTimes(1);
});

test('stop 清空预取队列，取消后不再发起后续预取请求', async () => {
  let rejectFetch: (reason: unknown) => void = () => {};
  const request = new Promise<{ respInfo: { status: number } }>(
    (_resolve, reject) => {
      rejectFetch = reject;
    },
  ) as Promise<{ respInfo: { status: number } }> & { cancel: jest.Mock };
  request.cancel = jest.fn(() => {
    const error = new Error('canceled');
    error.name = 'CanceledFetchError';
    rejectFetch(error);
    return Promise.resolve();
  });
  const fetch = jest.fn(() => request);
  mockedConfig.mockReturnValue({ fetch });
  const engine = createCloneTtsEngine();

  engine.prefetch?.('第一句。');
  engine.prefetch?.('第二句。');
  engine.prefetch?.('第三句。');
  await flush();
  expect(fetch).toHaveBeenCalledTimes(1);

  await engine.stop();
  await flush();
  await flush();

  // 在途请求被取消，排队中的预取项随之作废，没有新的请求发出
  expect(request.cancel).toHaveBeenCalled();
  expect(fetch).toHaveBeenCalledTimes(1);
});
