/**
 * 音频下载目录与文件名
 *
 * - 下载目录与播放缓存分家：下载文件在 DocumentDir/audio/{bookKey}，
 *   播放缓存在 CacheDir/tts、CacheDir/tts-emotion（自动清理，互不干扰）。
 * - 文件名统一由「章节起点 + 句序号 + 扩展名」推导，命名规则只有这里一份；
 *   数据库只存 extension，不存完整文件名。
 * - 只做路径计算与目录 / 文件的安全操作，不涉及数据库与状态。
 */

import { fs } from 'react-native-blob-util';

/** 下载音频根目录：应用私有文档目录下的 audio 子目录（系统不会自动清理） */
export const AUDIO_ROOT_DIR = `${fs.dirs.DocumentDir}/audio`;

/** 本书下载音频目录：DocumentDir/audio/{bookKey} */
export function getBookAudioDir(bookKey: string): string {
  return `${AUDIO_ROOT_DIR}/${bookKey}`;
}

/** 正式文件名：{章节起点}_{句序号}{扩展名}；扩展名含点，如 .wav / .mp3 */
export function buildAudioFileName(
  chapterStart: number,
  sentenceIndex: number,
  extension: string,
): string {
  return `${chapterStart}_${sentenceIndex}${extension}`;
}

/** 正式文件完整路径 */
export function buildAudioFilePath(
  bookKey: string,
  chapterStart: number,
  sentenceIndex: number,
  extension: string,
): string {
  return `${getBookAudioDir(bookKey)}/${buildAudioFileName(
    chapterStart,
    sentenceIndex,
    extension,
  )}`;
}

/** 下载中的临时文件路径：成功后重命名为正式文件，失败与取消只清理它 */
export function buildPartFilePath(
  bookKey: string,
  chapterStart: number,
  sentenceIndex: number,
): string {
  return `${getBookAudioDir(bookKey)}/${chapterStart}_${sentenceIndex}.part`;
}

/** 确保音频根目录存在 */
async function ensureAudioRootDir(): Promise<void> {
  if (!(await fs.exists(AUDIO_ROOT_DIR))) {
    await fs.mkdir(AUDIO_ROOT_DIR);
  }
}

/** 确保本书音频目录存在，返回目录路径 */
export async function ensureBookAudioDir(bookKey: string): Promise<string> {
  await ensureAudioRootDir();
  const dir = getBookAudioDir(bookKey);
  if (!(await fs.exists(dir))) {
    await fs.mkdir(dir);
  }
  return dir;
}

/** 删除单个文件；失败静默（清理是尽力而为，文件可能已被删除） */
export async function removeFileQuietly(path: string): Promise<void> {
  try {
    await fs.unlink(path);
  } catch {
    // 忽略：文件可能不存在或已被删除
  }
}

/**
 * 删除一本书的音频目录（递归删文件后尽力删目录）。
 * 目录不存在或删除失败都不抛错：调用方随后会删除数据库记录。
 */
export async function removeBookAudioDir(bookKey: string): Promise<void> {
  const dir = getBookAudioDir(bookKey);
  try {
    if (!(await fs.exists(dir))) {
      return;
    }
    const names = await fs.ls(dir);
    await Promise.all(
      names.map(name => removeFileQuietly(`${dir}/${name}`)),
    );
    // 目录本身尽力删除：个别机型目录删除失败时残留空目录不影响功能
    await removeFileQuietly(dir);
  } catch {
    // 忽略：目录清理是尽力而为
  }
}
