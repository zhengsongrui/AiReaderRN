/**
 * 听书统一入口单元测试
 *
 * 覆盖：prepare + speak 调用顺序、朗读代次取消过期请求、stopTts 转发到引擎、
 *       isTtsCancelled 错误码判断。
 */

import { createTtsEngine } from '../src/services/reader/tts/engines';
import {
  isTtsCancelled,
  speakText,
  stopTts,
} from '../src/services/reader/tts/ttsClient';

/** 测试用引擎桩：三个方法都可由用例替换实现 */
const mockEngine = {
  prepare: jest.fn(),
  speak: jest.fn(),
  stop: jest.fn(),
};

jest.mock('../src/services/reader/tts/engines', () => ({
  createTtsEngine: jest.fn(() => mockEngine),
}));

const mockedCreateTtsEngine = createTtsEngine as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockEngine.prepare.mockReset().mockResolvedValue(undefined);
  mockEngine.speak.mockReset().mockResolvedValue(undefined);
  mockEngine.stop.mockReset().mockResolvedValue(undefined);
});

test('speakText 按先 prepare 后 speak 的顺序调用引擎', async () => {
  await speakText('第一句。');

  expect(mockEngine.prepare).toHaveBeenCalledTimes(1);
  expect(mockEngine.speak).toHaveBeenNthCalledWith(1, '第一句。');
  expect(mockedCreateTtsEngine).toHaveBeenCalledTimes(1);

  // 再次朗读复用缓存引擎，不重复创建实例
  await speakText('第二句。');
  expect(mockedCreateTtsEngine).toHaveBeenCalledTimes(1);
  expect(mockEngine.speak).toHaveBeenNthCalledWith(2, '第二句。');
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

test('isTtsCancelled 只认 code 为 cancelled 的错误', () => {
  expect(isTtsCancelled({ code: 'cancelled' })).toBe(true);
  expect(isTtsCancelled(new Error('普通错误'))).toBe(false);
  expect(isTtsCancelled(null)).toBe(false);
  expect(isTtsCancelled(undefined)).toBe(false);
});
