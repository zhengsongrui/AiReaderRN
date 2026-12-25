/**
 * 「音频播放」引擎单元测试
 *
 * 覆盖：有记录且文件存在时播放已下载文件、缺上下文 / 缺记录 / 缺文件返回 missing、
 *       暂停 / 继续 / 停止委托原生播放器、缺原生模块时报 engine。
 */

import { NativeModules } from 'react-native';
import { fs } from 'react-native-blob-util';

import { findSentenceDownload } from '../src/db/audioDownloadRepo';
import {
  createAudioFileEngine,
  MISSING_AUDIO_MESSAGE,
} from '../src/services/reader/tts/engines/audioFileEngine';

jest.mock('../src/db/audioDownloadRepo', () => ({
  findSentenceDownload: jest.fn(),
}));

const mockedFind = findSentenceDownload as jest.Mock;
const mockedExists = (fs as unknown as { exists: jest.Mock }).exists;

/** 原生播放模块桩 */
const mockPlayer = {
  playFile: jest.fn(async () => {}),
  pause: jest.fn(async () => true),
  resume: jest.fn(async () => true),
  stop: jest.fn(async () => {}),
};

/** 句子定位上下文 */
const CONTEXT = { bookKey: 'test', chapterStart: 0, sentenceIndex: 1 };

/** 已下载记录 */
const RECORD = {
  bookKey: 'test',
  chapterStart: 0,
  sentenceIndex: 1,
  extension: '.wav',
  engineId: 'clonetts',
  fileSize: 128,
  createdAt: 1,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockedFind.mockResolvedValue(RECORD);
  mockedExists.mockResolvedValue(true);
  mockPlayer.playFile.mockReset().mockResolvedValue(undefined);
  mockPlayer.pause.mockReset().mockResolvedValue(true);
  mockPlayer.resume.mockReset().mockResolvedValue(true);
  mockPlayer.stop.mockReset().mockResolvedValue(undefined);
  (NativeModules as Record<string, unknown>).TtsPlayer = mockPlayer;
});

afterEach(() => {
  delete (NativeModules as Record<string, unknown>).TtsPlayer;
});

test('有记录且文件存在时直接播放已下载文件', async () => {
  const engine = createAudioFileEngine();

  await engine.speak('甲。', undefined, CONTEXT);

  expect(mockedFind).toHaveBeenCalledWith('test', 0, 1);
  expect(mockPlayer.playFile).toHaveBeenCalledWith(
    '/mock/documents/audio/test/0_1.wav',
  );
});

test('缺上下文、缺记录或缺文件时返回 missing 错误', async () => {
  const engine = createAudioFileEngine();

  await expect(engine.speak('甲。')).rejects.toMatchObject({
    code: 'missing',
    message: MISSING_AUDIO_MESSAGE,
  });

  mockedFind.mockResolvedValueOnce(null);
  await expect(engine.speak('甲。', undefined, CONTEXT)).rejects.toMatchObject({
    code: 'missing',
  });

  mockedFind.mockResolvedValueOnce(RECORD);
  mockedExists.mockResolvedValueOnce(false);
  await expect(engine.speak('甲。', undefined, CONTEXT)).rejects.toMatchObject({
    code: 'missing',
  });
  expect(mockPlayer.playFile).not.toHaveBeenCalled();
});

test('暂停 / 继续 / 停止委托原生播放器，缺模块时安全返回', async () => {
  const engine = createAudioFileEngine();

  expect(await engine.pause?.()).toBe(true);
  expect(await engine.resume?.()).toBe(true);
  await engine.stop();
  expect(mockPlayer.stop).toHaveBeenCalled();

  delete (NativeModules as Record<string, unknown>).TtsPlayer;
  expect(await engine.pause?.()).toBe(false);
  expect(await engine.resume?.()).toBe(false);
  await expect(engine.stop()).resolves.toBeUndefined();
  await expect(engine.speak('甲。', undefined, CONTEXT)).rejects.toMatchObject({
    code: 'engine',
  });
});
