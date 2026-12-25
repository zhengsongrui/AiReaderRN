/**
 * 语气 TTS 引擎单元测试
 *
 * 覆盖：三种情感模式的请求体互斥与语速换算、POST JSON 请求与 mp3 缓存、
 *       缓存命中直接播放、缓存键随语气参数变化、预取去重与朗读共享、
 *       HTTP/网络错误映射 network、播放失败映射 engine。
 */

import { NativeModules } from 'react-native';
import ReactNativeBlobUtil, { fs } from 'react-native-blob-util';

import { getListenSettings } from '../src/services/common/listenSettings';
import {
  buildEmotionRequestPayload,
  createEmotionTtsEngine,
} from '../src/services/reader/tts/engines/emotionTtsEngine';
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

/** 测试用听书设置：地址故意带末尾斜杠，验证请求地址会去掉它 */
const SETTINGS: ListenSettings = {
  engineId: 'emotiontts',
  systemSpeed: 10,
  cloneBaseUrl: 'http://127.0.0.1:8883',
  cloneVoice: '',
  cloneSpeed: 10,
  clonePrefetchCount: 2,
  emotionBaseUrl: 'http://live2d.zhengsongrui.life/',
  emotionVoice: '',
  emotionSpeed: 12,
  emotionPrefetchCount: 2,
  emotionAlpha: 0.65,
  emotionMode: 3,
  emotionAudioPrompt: '',
  emotionVector: [0, 0, 0, 0, 0, 0, 0, 1],
  emotionText: '开心地说',
  downloadEngineId: 'emotiontts',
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

test('请求体按情感模式互斥下发字段，语速档位换算为倍率', () => {
  const base = { ...SETTINGS };

  // 模式 3：只带文本情感；默认音色不下发 voice
  expect(buildEmotionRequestPayload({ ...base, emotionVoice: '' }, '你好。')).toEqual({
    text: '你好。',
    speed: 1.2,
    emotionMode: 3,
    emoAlpha: 0.65,
    format: 'mp3',
    emoText: '开心地说',
  });

  // 模式 2：带音色与八维向量，不带文本情感与参考音频
  expect(
    buildEmotionRequestPayload(
      {
        ...base,
        emotionVoice: 'malele_3',
        emotionMode: 2,
        emotionVector: [1, 0, 0, 0, 0, 0, 0, 0.5],
      },
      '你好。',
    ),
  ).toEqual({
    text: '你好。',
    voice: 'malele_3',
    speed: 1.2,
    emotionMode: 2,
    emoAlpha: 0.65,
    format: 'mp3',
    emoVector: [1, 0, 0, 0, 0, 0, 0, 0.5],
  });

  // 模式 1：只带参考音频；参考音频为空串时不下发
  expect(
    buildEmotionRequestPayload(
      { ...base, emotionMode: 1, emotionAudioPrompt: 'malele_3' },
      '你好。',
    ),
  ).toEqual({
    text: '你好。',
    speed: 1.2,
    emotionMode: 1,
    emoAlpha: 0.65,
    format: 'mp3',
    emoAudioPrompt: 'malele_3',
  });
  expect(
    buildEmotionRequestPayload(
      { ...base, emotionMode: 1, emotionAudioPrompt: '  ' },
      '你好。',
    ),
  ).not.toHaveProperty('emoAudioPrompt');
});

test('以 POST JSON 请求 /emotion-tts 并把音频缓存为 mp3', async () => {
  const fetch = jest.fn(async () => ({ respInfo: { status: 200 } }));
  mockedConfig.mockReturnValue({ fetch });
  const engine = createEmotionTtsEngine();

  await engine.speak('你好。');

  expect(mockedConfig).toHaveBeenCalledWith({
    path: expect.stringMatching(
      /^\/mock\/cache\/tts-emotion\/[0-9a-f]{16}\.mp3$/,
    ),
  });
  expect(fetch).toHaveBeenCalledWith(
    'POST',
    'http://live2d.zhengsongrui.life/emotion-tts',
    { 'Content-Type': 'application/json' },
    JSON.stringify({
      text: '你好。',
      speed: 1.2,
      emotionMode: 3,
      emoAlpha: 0.65,
      format: 'mp3',
      emoText: '开心地说',
    }),
  );
  expect(mockPlayer.playFile).toHaveBeenCalledWith(
    expect.stringMatching(/\.mp3$/),
  );
});

test('缓存命中时直接播放本地文件，不发起请求', async () => {
  mockedExists.mockResolvedValue(true);
  const engine = createEmotionTtsEngine();

  await engine.speak('你好。');

  expect(mockedConfig).not.toHaveBeenCalled();
  expect(mockPlayer.playFile).toHaveBeenCalledWith(
    expect.stringMatching(
      /^\/mock\/cache\/tts-emotion\/[0-9a-f]{16}\.mp3$/,
    ),
  );
});

test('缓存键随语气浓度变化，不会误用旧音频', async () => {
  const engine = createEmotionTtsEngine();

  await engine.speak('同一句。');
  // 改语气浓度后同一句文本必须重新合成到不同缓存文件
  mockedGetListenSettings.mockReturnValue({ ...SETTINGS, emotionAlpha: 0.9 });
  await engine.speak('同一句。');

  const firstPath = mockedConfig.mock.calls[0][0].path;
  const secondPath = mockedConfig.mock.calls[1][0].path;
  expect(firstPath).not.toBe(secondPath);
  expect(mockedConfig).toHaveBeenCalledTimes(2);
});

test('预取不播放，进行中的同一请求只合成一次且与朗读共享', async () => {
  let resolveFetch: (value: { respInfo: { status: number } }) => void =
    () => {};
  const fetch = jest.fn(
    () =>
      new Promise<{ respInfo: { status: number } }>(resolve => {
        resolveFetch = resolve;
      }),
  );
  mockedConfig.mockReturnValue({ fetch });
  const engine = createEmotionTtsEngine();

  engine.prefetch?.('下一句。');
  engine.prefetch?.('下一句。');
  await flush();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(mockPlayer.playFile).not.toHaveBeenCalled();

  // 预取仍在进行时朗读同一文本：共用同一次合成
  const speaking = engine.speak('下一句。');
  resolveFetch({ respInfo: { status: 200 } });
  await speaking;
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(mockPlayer.playFile).toHaveBeenCalledTimes(1);
});

test('HTTP 与网络错误映射为 network，播放失败映射为 engine', async () => {
  const engine = createEmotionTtsEngine();

  mockedConfig.mockReturnValue({
    fetch: jest.fn(async () => ({ respInfo: { status: 500 } })),
  });
  await expect(engine.speak('服务错误。')).rejects.toMatchObject({
    code: 'network',
  });

  mockedConfig.mockReturnValue({
    fetch: jest.fn(async () => {
      throw new Error('connect refused');
    }),
  });
  await expect(engine.speak('网络断开。')).rejects.toMatchObject({
    code: 'network',
  });

  mockedExists.mockResolvedValue(true);
  mockPlayer.playFile.mockRejectedValueOnce(new Error('播放器异常'));
  await expect(engine.speak('播放失败。')).rejects.toMatchObject({
    code: 'engine',
    message: '播放器异常',
  });
});
