/**
 * 原生本地播放模块封装单元测试
 *
 * 覆盖：模块缺失提示、播放 / 暂停 / 继续 / 停止转发、播放错误归一（cancelled / engine）。
 */

import { NativeModules } from 'react-native';

import {
  normalizePlaybackError,
  pauseLocalPlayer,
  playLocalAudioFile,
  requirePlayer,
  resumeLocalPlayer,
  stopLocalPlayer,
} from '../src/services/reader/tts/ttsPlayerNative';

/** 原生播放模块桩 */
const mockPlayer = {
  playFile: jest.fn(async () => {}),
  pause: jest.fn(async () => true),
  resume: jest.fn(async () => false),
  stop: jest.fn(async () => {}),
};

beforeEach(() => {
  jest.clearAllMocks();
  mockPlayer.playFile.mockReset().mockResolvedValue(undefined);
  mockPlayer.pause.mockReset().mockResolvedValue(true);
  mockPlayer.resume.mockReset().mockResolvedValue(false);
  mockPlayer.stop.mockReset().mockResolvedValue(undefined);
  delete (NativeModules as Record<string, unknown>).TtsPlayer;
});

afterEach(() => {
  delete (NativeModules as Record<string, unknown>).TtsPlayer;
});

test('原生模块缺失时给出重装提示', () => {
  expect(() => requirePlayer()).toThrow('TtsPlayer');
});

test('播放 / 暂停 / 继续 / 停止转发到原生模块并归一错误', async () => {
  (NativeModules as Record<string, unknown>).TtsPlayer = mockPlayer;

  await playLocalAudioFile('/mock/documents/audio/test/0_0.wav');
  expect(mockPlayer.playFile).toHaveBeenCalledWith(
    '/mock/documents/audio/test/0_0.wav',
  );
  expect(await pauseLocalPlayer()).toBe(true);
  expect(await resumeLocalPlayer()).toBe(false);
  await stopLocalPlayer();
  expect(mockPlayer.stop).toHaveBeenCalled();

  // 播放失败归为 engine，取消保持 cancelled
  mockPlayer.playFile.mockRejectedValueOnce(new Error('播放器异常'));
  await expect(playLocalAudioFile('/x.wav')).rejects.toMatchObject({
    code: 'engine',
    message: '播放器异常',
  });
  mockPlayer.playFile.mockRejectedValueOnce(
    Object.assign(new Error('被停止'), { code: 'cancelled' }),
  );
  await expect(playLocalAudioFile('/x.wav')).rejects.toMatchObject({
    code: 'cancelled',
  });
  expect(normalizePlaybackError(null)).toMatchObject({
    code: 'engine',
    message: '本地音频播放失败',
  });
});

test('模块缺失时播放报 engine，暂停 / 继续返回 false，停止静默', async () => {
  await expect(playLocalAudioFile('/x.wav')).rejects.toMatchObject({
    code: 'engine',
  });
  expect(await pauseLocalPlayer()).toBe(false);
  expect(await resumeLocalPlayer()).toBe(false);
  await expect(stopLocalPlayer()).resolves.toBeUndefined();
});
