/**
 * 音频下载路径单元测试
 *
 * 覆盖：文件名与路径推导（章节起点 + 句序号 + 扩展名）、目录位置与播放缓存分开、
 *       文件删除静默、目录递归清理。
 */

import { fs } from 'react-native-blob-util';

import {
  AUDIO_ROOT_DIR,
  buildAudioFileName,
  buildAudioFilePath,
  buildPartFilePath,
  getBookAudioDir,
  removeBookAudioDir,
  removeFileQuietly,
} from '../src/services/audio/audioPaths';

/** 把 mock 后的 fs 收窄成测试需要的文件操作 */
const mockedFs = fs as unknown as {
  exists: jest.Mock;
  ls: jest.Mock;
  unlink: jest.Mock;
};

beforeEach(() => {
  jest.clearAllMocks();
  mockedFs.exists.mockResolvedValue(false);
  mockedFs.ls.mockResolvedValue([]);
  mockedFs.unlink.mockResolvedValue(undefined);
});

test('文件名与路径由章节起点 + 句序号 + 扩展名推导', () => {
  expect(buildAudioFileName(100, 2, '.wav')).toBe('100_2.wav');
  expect(buildAudioFilePath('test', 100, 2, '.mp3')).toBe(
    '/mock/documents/audio/test/100_2.mp3',
  );
  expect(buildPartFilePath('test', 100, 2)).toBe(
    '/mock/documents/audio/test/100_2.part',
  );
  expect(getBookAudioDir('test')).toBe('/mock/documents/audio/test');
  // 下载目录在 DocumentDir 下，与 CacheDir 的播放缓存互不相交
  expect(AUDIO_ROOT_DIR).toBe('/mock/documents/audio');
});

test('删除文件失败静默：文件不存在或已被删除都不抛错', async () => {
  mockedFs.unlink.mockRejectedValueOnce(new Error('missing'));
  await expect(removeFileQuietly('/mock/a.wav')).resolves.toBeUndefined();
});

test('删除本书音频目录：逐文件清理后尽力删目录', async () => {
  mockedFs.exists.mockResolvedValueOnce(true);
  mockedFs.ls.mockResolvedValueOnce(['0_0.wav', '0_1.part']);
  await removeBookAudioDir('test');

  expect(mockedFs.unlink).toHaveBeenCalledWith(
    '/mock/documents/audio/test/0_0.wav',
  );
  expect(mockedFs.unlink).toHaveBeenCalledWith(
    '/mock/documents/audio/test/0_1.part',
  );
  expect(mockedFs.unlink).toHaveBeenCalledWith('/mock/documents/audio/test');
});

test('目录不存在时直接返回，不发起删除', async () => {
  mockedFs.exists.mockResolvedValueOnce(false);
  await removeBookAudioDir('test');
  expect(mockedFs.ls).not.toHaveBeenCalled();
  expect(mockedFs.unlink).not.toHaveBeenCalled();
});
