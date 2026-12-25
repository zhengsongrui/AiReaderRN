/**
 * 听书统一入口单元测试
 *
 * 覆盖：prepare + speak 调用顺序、朗读代次取消过期请求、stopTts 转发到引擎、
 *       预热与预取转发、按 engineId 切换引擎、暂停 / 继续快照与回退、
 *       isTtsCancelled 错误码判断。
 */

import { getListenSettings } from '../src/services/common/listenSettings';
import { createTtsEngine } from '../src/services/reader/tts/engines';
import {
  isTtsCancelled,
  pauseTts,
  prefetchText,
  prepareTts,
  resumeTts,
  speakText,
  stopTts,
} from '../src/services/reader/tts/ttsClient';

/** 测试用引擎桩：方法都可由用例替换实现 */
const mockEngine = {
  prepare: jest.fn(),
  speak: jest.fn(),
  prefetch: jest.fn(),
  pause: jest.fn(),
  resume: jest.fn(),
  stop: jest.fn(),
};

/** 完整听书设置：暂停快照会读取全部音频配置字段 */
const BASE_SETTINGS = {
  engineId: 'system' as const,
  systemSpeed: 10,
  cloneBaseUrl: 'http://127.0.0.1:8883',
  cloneVoice: '',
  cloneSpeed: 10,
  clonePrefetchCount: 2,
  emotionBaseUrl: 'http://live2d.zhengsongrui.life',
  emotionVoice: '',
  emotionSpeed: 10,
  emotionPrefetchCount: 2,
  emotionAlpha: 0.65,
  emotionMode: 3 as const,
  emotionAudioPrompt: '',
  emotionVector: [0, 0, 0, 0, 0, 0, 0, 1],
  emotionText: '',
  downloadEngineId: 'clonetts' as const,
};

jest.mock('../src/services/common/listenSettings', () => ({
  getListenSettings: jest.fn(),
}));

jest.mock('../src/services/reader/tts/engines', () => ({
  createTtsEngine: jest.fn(() => mockEngine),
}));

const mockedGetListenSettings = getListenSettings as jest.Mock;
const mockedCreateTtsEngine = createTtsEngine as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockedGetListenSettings.mockReturnValue({ ...BASE_SETTINGS });
  mockedCreateTtsEngine.mockReset().mockImplementation(() => mockEngine);
  mockEngine.prepare.mockReset().mockResolvedValue(undefined);
  mockEngine.speak.mockReset().mockResolvedValue(undefined);
  mockEngine.prefetch.mockReset();
  mockEngine.pause.mockReset().mockResolvedValue(false);
  mockEngine.resume.mockReset().mockResolvedValue(false);
  mockEngine.stop.mockReset().mockResolvedValue(undefined);
});

test('speakText 按先 prepare 后 speak 的顺序调用引擎并透传下一句文本与句子上下文', async () => {
  await speakText('第一句。', '下一句。');

  expect(mockEngine.prepare).toHaveBeenCalledTimes(1);
  expect(mockEngine.speak).toHaveBeenNthCalledWith(
    1,
    '第一句。',
    '下一句。',
    undefined,
  );
  expect(mockedCreateTtsEngine).toHaveBeenCalledTimes(1);
  expect(mockedCreateTtsEngine).toHaveBeenCalledWith('system');

  // 再次朗读复用缓存引擎，不重复创建实例
  await speakText('第二句。', undefined, {
    bookKey: 'test',
    chapterStart: 0,
    sentenceIndex: 1,
  });
  expect(mockedCreateTtsEngine).toHaveBeenCalledTimes(1);
  expect(mockEngine.speak).toHaveBeenNthCalledWith(2, '第二句。', undefined, {
    bookKey: 'test',
    chapterStart: 0,
    sentenceIndex: 1,
  });
});

test('prepare 期间 stopTts 会让本次请求以 cancelled 结束且不发声', async () => {
  let resolvePrepare: () => void = () => {};
  mockEngine.prepare.mockImplementationOnce(
    () =>
      new Promise<void>(resolve => {
        resolvePrepare = resolve;
      }),
  );

  const pending = speakText('会被取消的句子。');
  await stopTts();
  resolvePrepare();

  await expect(pending).rejects.toMatchObject({ code: 'cancelled' });
  expect(mockEngine.speak).not.toHaveBeenCalled();
});

test('stopTts 立即转发到引擎 stop', async () => {
  // 确保引擎已创建（先朗读一次）
  await speakText('预热。');
  mockEngine.stop.mockClear();

  await stopTts();

  expect(mockEngine.stop).toHaveBeenCalledTimes(1);
});

test('prefetchText 转发到引擎 prefetch，空文本不触发', () => {
  prefetchText('下一句。');
  expect(mockEngine.prefetch).toHaveBeenCalledWith('下一句。');

  // 空文本不触发预取
  prefetchText('');
  expect(mockEngine.prefetch).toHaveBeenCalledTimes(1);
});

test('prepareTts 预热当前引擎并吞掉错误', async () => {
  await prepareTts();
  expect(mockEngine.prepare).toHaveBeenCalled();

  mockEngine.prepare.mockRejectedValueOnce(new Error('init failed'));
  await expect(prepareTts()).resolves.toBeUndefined();
});

test('pauseTts 与 resumeTts 在配置未变时接续引擎暂停', async () => {
  await speakText('预热引擎。');
  mockEngine.pause.mockResolvedValueOnce(true);
  mockEngine.resume.mockResolvedValueOnce(true);

  await expect(pauseTts()).resolves.toBe(true);
  await expect(resumeTts()).resolves.toBe(true);

  expect(mockEngine.pause).toHaveBeenCalledTimes(1);
  expect(mockEngine.resume).toHaveBeenCalledTimes(1);
  expect(mockEngine.stop).not.toHaveBeenCalled();
});

test('暂停期间修改音频配置时 resumeTts 返回 false 并停止旧引擎', async () => {
  await speakText('预热引擎。');
  mockEngine.pause.mockResolvedValueOnce(true);
  mockEngine.stop.mockClear();

  await expect(pauseTts()).resolves.toBe(true);
  mockedGetListenSettings.mockReturnValue({ ...BASE_SETTINGS, systemSpeed: 20 });

  await expect(resumeTts()).resolves.toBe(false);
  expect(mockEngine.resume).not.toHaveBeenCalled();
  expect(mockEngine.stop).toHaveBeenCalledTimes(1);
});

test('暂停失败或引擎不支持暂停时 pauseTts 返回 false', async () => {
  await speakText('预热引擎。');
  mockEngine.pause.mockResolvedValueOnce(false);
  await expect(pauseTts()).resolves.toBe(false);

  // 没有暂停快照时不能继续
  await expect(resumeTts()).resolves.toBe(false);
  expect(mockEngine.resume).not.toHaveBeenCalled();
});

test('engineId 变化时停止旧引擎并创建新引擎', async () => {
  // 确保当前处于系统引擎并使用缓存实例
  mockedGetListenSettings.mockReturnValue({ ...BASE_SETTINGS });
  await speakText('系统句。');
  const createCallsBefore = mockedCreateTtsEngine.mock.calls.length;
  mockEngine.stop.mockClear();

  const cloneEngine = {
    prepare: jest.fn(async () => {}),
    speak: jest.fn(async () => {}),
    prefetch: jest.fn(),
    stop: jest.fn(async () => {}),
  };
  mockedCreateTtsEngine.mockImplementationOnce(() => cloneEngine);
  mockedGetListenSettings.mockReturnValue({
    ...BASE_SETTINGS,
    engineId: 'clonetts',
  });

  await speakText('克隆句。');

  expect(mockEngine.stop).toHaveBeenCalled();
  expect(cloneEngine.speak).toHaveBeenCalledWith('克隆句。', undefined, undefined);
  expect(mockedCreateTtsEngine).toHaveBeenCalledTimes(createCallsBefore + 1);
  expect(mockedCreateTtsEngine).toHaveBeenLastCalledWith('clonetts');
});

test('isTtsCancelled 只认 code 为 cancelled 的错误', () => {
  expect(isTtsCancelled({ code: 'cancelled' })).toBe(true);
  expect(isTtsCancelled(new Error('普通错误'))).toBe(false);
  expect(isTtsCancelled(null)).toBe(false);
  expect(isTtsCancelled(undefined)).toBe(false);
});
