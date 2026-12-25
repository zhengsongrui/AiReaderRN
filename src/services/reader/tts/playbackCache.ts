/**
 * 播放缓存自动清理
 *
 * - 播放缓存（CacheDir/tts、CacheDir/tts-emotion）只用于在线合成引擎的临时播放，
 *   启动时清空一次；运行期仍由 localAudioEngine 的「30 个文件上限 + 每 10 次清理」滚动删除。
 * - 目录名由引擎配置派生（PLAYBACK_CACHE_DIRS），不在这里再写一份。
 * - 下载音频在 DocumentDir/audio，与播放缓存目录不相交，不会在这里被清理。
 */
import { fs } from 'react-native-blob-util';

import { PLAYBACK_CACHE_DIRS } from './engines';

/** 清空一个缓存目录内的文件（不删目录本身）；失败静默 */
async function clearCacheDir(dir: string): Promise<void> {
  if (!(await fs.exists(dir))) {
    return;
  }
  const names = await fs.ls(dir);
  await Promise.all(
    names.map(name => fs.unlink(`${dir}/${name}`).catch(() => {})),
  );
}

/**
 * 清空全部播放缓存目录；只在启动时调用。
 * 此时还没有引擎实例，无需同步引擎内存里的就绪路径集合；失败静默（缓存只是加速手段）。
 */
export async function clearPlaybackCaches(): Promise<void> {
  await Promise.all(
    PLAYBACK_CACHE_DIRS.map(cacheDir =>
      clearCacheDir(`${fs.dirs.CacheDir}/${cacheDir}`).catch(() => {}),
    ),
  );
}
