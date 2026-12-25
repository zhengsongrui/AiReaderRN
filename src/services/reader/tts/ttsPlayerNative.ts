/**
 * 原生本地播放模块（TtsPlayer）访问封装
 *
 * - 播放缓存引擎、音频播放引擎与试听共用这一层：模块获取、缺失提示、暂停/继续/停止与错误归一只有一份。
 * - 对应 android/app/src/main/java/com/aireaderrn/tts/TtsPlayerModule.kt 的 @ReactMethod。
 */
import { NativeModules } from 'react-native';

import { createTtsError, type TtsError } from './ttsErrors';

/** 原生本地播放模块调用签名，与 TtsPlayerModule.kt 的 @ReactMethod 一一对应 */
export type TtsPlayerNativeModule = {
  playFile(path: string): Promise<void>;
  /** 预加载下一句本地文件；老版本原生模块可能缺失，调用前需判断 */
  preloadNext?(path: string): Promise<void>;
  /** 暂停 / 继续当前本地播放；老版本原生模块可能缺失 */
  pause?(): Promise<boolean>;
  resume?(): Promise<boolean>;
  stop(): Promise<void>;
};

/** 运行时读取原生播放模块，便于重载与测试替换 */
export function getPlayerModule(): TtsPlayerNativeModule | null {
  return (
    (NativeModules as { TtsPlayer?: TtsPlayerNativeModule }).TtsPlayer ?? null
  );
}

/** 取原生播放模块；缺失时给出重装提示 */
export function requirePlayer(): TtsPlayerNativeModule {
  const player = getPlayerModule();
  if (!player) {
    throw createTtsError(
      'engine',
      '未找到本地音频播放模块（TtsPlayer）。原生代码改动后需要重新安装 App：npx react-native run-android。',
    );
  }
  return player;
}

/** 播放失败统一归一：cancelled 保持静默，其余归为 engine */
export function normalizePlaybackError(error: unknown): TtsError {
  const code = (error as { code?: string } | null)?.code;
  if (code === 'cancelled') {
    return createTtsError('cancelled', '朗读已取消');
  }
  const message =
    error instanceof Error && error.message
      ? error.message
      : '本地音频播放失败';
  return createTtsError('engine', message);
}

/** 播放一个本地音频文件：缺模块或播放失败统一按错误约定抛出 */
export async function playLocalAudioFile(path: string): Promise<void> {
  const player = requirePlayer();
  try {
    await player.playFile(path);
  } catch (error) {
    throw normalizePlaybackError(error);
  }
}

/** 暂停当前本地播放；原生模块不支持或失败时返回 false（调用方按停止处理） */
export async function pauseLocalPlayer(): Promise<boolean> {
  const player = getPlayerModule();
  if (!player?.pause) {
    return false;
  }
  try {
    return await player.pause();
  } catch {
    return false;
  }
}

/** 继续当前本地播放；原生模块不支持或失败时返回 false */
export async function resumeLocalPlayer(): Promise<boolean> {
  const player = getPlayerModule();
  if (!player?.resume) {
    return false;
  }
  try {
    return await player.resume();
  } catch {
    return false;
  }
}

/** 停止当前本地播放：尽力而为，缺少模块或失败都不抛错 */
export async function stopLocalPlayer(): Promise<void> {
  const player = getPlayerModule();
  if (!player) {
    return;
  }
  try {
    await player.stop();
  } catch {
    // 忽略：停止是尽力而为
  }
}
