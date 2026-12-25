/**
 * 合成请求落盘共享层单元测试
 *
 * 覆盖：GET / POST 请求参数、状态码非 2xx 映射 network、网络失败映射 network、
 *       CanceledFetchError 映射 cancelled。播放缓存与下载队列共用这一份实现。
 */

import ReactNativeBlobUtil from 'react-native-blob-util';

import { startAudioFetch } from '../src/services/reader/tts/audioFetch';

const mockedConfig = ReactNativeBlobUtil.config as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
});

test('GET 只传方法与地址，POST 额外带请求头与请求体', async () => {
  const fetch = jest.fn(async () => ({ respInfo: { status: 200 } }));
  mockedConfig.mockReturnValue({ fetch });

  await startAudioFetch(
    { method: 'GET', url: 'http://127.0.0.1:8883/api/tts?text=a' },
    '/tmp/a.part',
    'CloneTTS',
  ).promise;
  expect(mockedConfig).toHaveBeenCalledWith({ path: '/tmp/a.part' });
  expect(fetch).toHaveBeenNthCalledWith(
    1,
    'GET',
    'http://127.0.0.1:8883/api/tts?text=a',
  );

  await startAudioFetch(
    {
      method: 'POST',
      url: 'http://live2d/emotion-tts',
      headers: { 'Content-Type': 'application/json' },
      body: '{"text":"a"}',
    },
    '/tmp/b.part',
    '语气 TTS',
  ).promise;
  expect(fetch).toHaveBeenNthCalledWith(
    2,
    'POST',
    'http://live2d/emotion-tts',
    { 'Content-Type': 'application/json' },
    '{"text":"a"}',
  );
});

test('状态码非 2xx、网络失败与取消分别归一为 network / cancelled', async () => {
  // 服务返回错误：错误文案带服务名与状态码
  mockedConfig.mockReturnValue({
    fetch: jest.fn(async () => ({ respInfo: { status: 500 } })),
  });
  await expect(
    startAudioFetch(
      { method: 'GET', url: 'http://x/api/tts' },
      '/tmp/a.part',
      'CloneTTS',
    ).promise,
  ).rejects.toMatchObject({
    code: 'network',
    message: 'CloneTTS 服务返回错误（HTTP 500）',
  });

  // 网络不可达
  mockedConfig.mockReturnValue({
    fetch: jest.fn(async () => {
      throw new Error('connect refused');
    }),
  });
  await expect(
    startAudioFetch(
      { method: 'GET', url: 'http://x/api/tts' },
      '/tmp/a.part',
      'CloneTTS',
    ).promise,
  ).rejects.toMatchObject({
    code: 'network',
    message: '无法连接 CloneTTS 服务，请检查服务地址与网络',
  });

  // 主动取消：归为静默的 cancelled
  mockedConfig.mockReturnValue({
    fetch: jest.fn(async () => {
      const error = new Error('canceled');
      error.name = 'CanceledFetchError';
      throw error;
    }),
  });
  await expect(
    startAudioFetch(
      { method: 'GET', url: 'http://x/api/tts' },
      '/tmp/a.part',
      'CloneTTS',
    ).promise,
  ).rejects.toMatchObject({ code: 'cancelled' });
});
