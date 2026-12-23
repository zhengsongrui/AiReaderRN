/**
 * 本地音频引擎共享内核
 *
 * CloneTTS 与语气 TTS 共用同一套机制：请求在线服务把整段音频下载到应用缓存，再用原生 MediaPlayer 播放。
 * 各引擎只提供「缓存键」与「请求构造」两个差异点，其余机制统一由本内核实现：
 * - 缓存文件名由缓存键哈希得到，配置变化不会误用旧音频；不同引擎用不同缓存目录，互不误删。
 * - prefetch 只下载不发声；同一缓存键的并发请求共用一次下载。
 * - 预取请求按 FIFO 串行排队（同一时刻只跑一个，避免服务端并发排队与显存压力）；
 *   当前句与下一句属于紧急请求，不参与排队且可插队立即下载。
 * - 当前句播放时预加载下一句并交由原生无缝接续，减少句间间隔。
 * - pause / resume 保留当前句播放进度，stop 同步作废朗读、取消在途下载并停止播放器。
 * - 错误码约定：cancelled 静默；network 表示服务不可用；engine 表示缓存或播放失败。
 */
import { NativeModules } from 'react-native';
import ReactNativeBlobUtil, { fs } from 'react-native-blob-util';

import type { ListenSettings } from '../../../../types/tts.types';
import { getListenSettings } from '../../../common/listenSettings';
import type { TtsEngine } from '../types/ttsEngine.types';

/** 原生本地播放模块调用签名，与 TtsPlayerModule.kt 的 @ReactMethod 一一对应 */
type TtsPlayerNativeModule = {
  playFile(path: string): Promise<void>;
  /** 预加载下一句本地文件；老版本原生模块可能缺失，调用前需判断 */
  preloadNext?(path: string): Promise<void>;
  /** 暂停 / 继续当前本地播放；老版本原生模块可能缺失 */
  pause?(): Promise<boolean>;
  resume?(): Promise<boolean>;
  stop(): Promise<void>;
};

/** 可取消的下载任务：只依赖 blob-util 返回任务的 cancel 方法 */
type CancelableTask = {
  cancel: (callback?: (reason?: unknown) => void) => Promise<void>;
};

/** 一次音频下载的共享状态 */
type DownloadEntry = {
  /** 底层下载任务；开始请求后才赋值，供 stop 取消 */
  task: CancelableTask | null;
  /** 是否已被 stop 取消 */
  cancelled: boolean;
  /** 是否紧急（当前句 / 下一句）：不参与预取排队，立即下载 */
  urgent: boolean;
  /** 是否正占用预取下载槽：只有占用者负责释放并把槽交给下一个等待项 */
  holdsSlot: boolean;
  /** 下载并返回本地文件路径 */
  promise: Promise<string>;
};

/** 合成请求描述：由具体引擎按自身协议构造 */
export type LocalAudioRequest = {
  /** 请求方法：CloneTTS 为 GET，语气 TTS 为 POST */
  method: 'GET' | 'POST';
  /** 完整请求地址 */
  url: string;
  /** 请求头：POST 时用于声明 JSON 请求体 */
  headers?: Record<string, string>;
  /** 请求体：GET 不传，POST 传 JSON 字符串 */
  body?: string;
};

/** 共享内核配置：不同引擎的全部差异点 */
export type LocalAudioEngineConfig = {
  /** 缓存子目录名：不同引擎分开存放，避免清理时互相误删 */
  cacheDir: string;
  /** 缓存文件扩展名（含点），与返回音频格式对应 */
  extension: string;
  /** 错误文案里的服务名，如 CloneTTS / 语气 TTS */
  serviceName: string;
  /** 缓存键：需覆盖所有影响合成结果的配置与文本 */
  buildCacheKey(settings: ListenSettings, text: string): string;
  /** 构造合成请求 */
  buildRequest(settings: ListenSettings, text: string): LocalAudioRequest;
};

/** 缓存文件上限：超过后删除最旧的文件 */
const MAX_CACHE_FILES = 30;

/** 每成功下载若干次触发一次旧文件清理，避免每句都扫描目录 */
const CLEANUP_EVERY = 10;

/**
 * 路径归属：暂停/恢复可能立即用同一路径发起新下载，
 * 旧下载失败清理时只删除仍归自己所有的文件，避免误删新下载。
 */
const pathOwners = new Map<string, DownloadEntry>();

/** 构造带 code 字段的错误（与 TtsEngine 错误约定一致） */
function createError(code: string, message: string): Error & { code: string } {
  const error = new Error(message) as Error & { code: string };
  error.code = code;
  return error;
}

/** 是否为引擎自身约定的错误码 */
function isTtsError(error: unknown): error is Error & { code: string } {
  const code = (error as { code?: string } | null)?.code;
  return code === 'cancelled' || code === 'network' || code === 'engine';
}

/** blob-util 取消下载时的错误识别（用于把取消归为静默的 cancelled） */
function isCanceledFetchError(error: unknown): boolean {
  const name = (error as { name?: string } | null)?.name;
  return name === 'CanceledFetchError';
}

/** 删除文件；失败静默（缓存清理是尽力而为） */
async function safeUnlink(path: string): Promise<void> {
  try {
    await fs.unlink(path);
  } catch {
    // 忽略：文件可能已被删除或尚未创建
  }
}

/** 双 32 位哈希：把缓存键压成固定长度文件名，降低长文本直接做文件名的风险 */
function hashString(input: string): string {
  let first = 5381;
  let second = 52711;
  for (let index = 0; index < input.length; index += 1) {
    const code = input.charCodeAt(index);
    first = (first * 33 + code) % 4294967296;
    second = (second * 65599 + code) % 4294967296;
  }
  return `${first.toString(16).padStart(8, '0')}${second
    .toString(16)
    .padStart(8, '0')}`;
}

/** 运行时读取原生播放模块，便于重载与测试替换 */
function getPlayerModule(): TtsPlayerNativeModule | null {
  return (
    (NativeModules as { TtsPlayer?: TtsPlayerNativeModule }).TtsPlayer ?? null
  );
}

/** 取原生播放模块；缺失时给出重装提示 */
function requirePlayer(): TtsPlayerNativeModule {
  const player = getPlayerModule();
  if (!player) {
    throw createError(
      'engine',
      '未找到本地音频播放模块（TtsPlayer）。原生代码改动后需要重新安装 App：npx react-native run-android。',
    );
  }
  return player;
}

/** 播放失败统一归一：cancelled 保持静默，其余归为 engine */
function normalizePlaybackError(error: unknown): Error {
  const code = (error as { code?: string } | null)?.code;
  if (code === 'cancelled') {
    return createError('cancelled', '朗读已取消');
  }
  const message =
    error instanceof Error && error.message
      ? error.message
      : '本地音频播放失败';
  return createError('engine', message);
}

/**
 * 创建本地音频引擎实例；实例由 ttsClient 缓存，不重复创建。
 * @param config 引擎差异配置：缓存目录、扩展名、服务名、缓存键与请求构造
 */
export function createLocalAudioEngine(
  config: LocalAudioEngineConfig,
): TtsEngine {
  /** 进行中的下载：同一缓存键共用一次下载，避免预取与朗读重复请求 */
  const pending = new Map<string, DownloadEntry>();

  /** 已确认落盘的缓存文件：命中时直接返回，省去每句 fs.exists 的异步桥接 */
  const readyPaths = new Set<string>();

  /** 朗读请求号：新 speak 或 stop 时自增，过期请求不再播放 */
  let speakToken = 0;

  /** 是否已做过首次缓存清理 */
  let cleaned = false;

  /** 成功下载计数：累计达到 CLEANUP_EVERY 时触发一次清理 */
  let downloadsSinceClean = 0;

  /** 预取下载槽是否被占用：同一时刻只允许一个预取请求在跑 */
  let slotBusy = false;

  /** 等待下载槽的预取项：严格先进先出 */
  const slotWaiters: Array<{ entry: DownloadEntry; resolve: () => void }> = [];

  /** 缓存目录：应用私有缓存下的引擎专属子目录 */
  function getCacheDir(): string {
    return `${fs.dirs.CacheDir}/${config.cacheDir}`;
  }

  /** 确保缓存目录存在 */
  async function ensureCacheDir(): Promise<void> {
    const dir = getCacheDir();
    if (!(await fs.exists(dir))) {
      await fs.mkdir(dir);
    }
  }

  /** 本地音频文件路径 */
  function getCachePath(key: string): string {
    return `${getCacheDir()}/${hashString(key)}${config.extension}`;
  }

  /**
   * 申请预取下载槽：空闲则立即占用；已被占用则排队等待。
   * urgent 项（当前句 / 下一句）不排队也不占槽，直接放行。
   */
  function acquireSlot(entry: DownloadEntry): Promise<void> {
    if (entry.urgent) {
      return Promise.resolve();
    }
    if (!slotBusy) {
      slotBusy = true;
      entry.holdsSlot = true;
      return Promise.resolve();
    }
    return new Promise<void>(resolve => {
      slotWaiters.push({ entry, resolve });
    });
  }

  /** 释放下载槽：交给队首等待项，没有等待项则标记空闲；未占槽的项直接跳过 */
  function releaseSlot(entry: DownloadEntry): void {
    if (!entry.holdsSlot) {
      return;
    }
    entry.holdsSlot = false;
    const next = slotWaiters.shift();
    if (next) {
      next.entry.holdsSlot = true;
      next.resolve();
      return;
    }
    slotBusy = false;
  }

  /**
   * 插队：把预取项提升为紧急并立刻放行（不占槽，槽仍归原占用者）。
   * 未在等待队列中时只标记紧急，后续申请下载槽会直接放行。
   */
  function promoteEntry(entry: DownloadEntry): void {
    entry.urgent = true;
    const index = slotWaiters.findIndex(waiter => waiter.entry === entry);
    if (index >= 0) {
      slotWaiters.splice(index, 1)[0].resolve();
    }
  }

  /** 把某一文本对应的进行中下载提升为紧急；不存在则忽略 */
  function promoteQueued(text: string): void {
    const settings = getListenSettings();
    const entry = pending.get(config.buildCacheKey(settings, text));
    if (entry) {
      promoteEntry(entry);
    }
  }

  /** 清理超出上限的最旧缓存文件，返回被删除的路径；失败静默 */
  async function pruneCache(): Promise<string[]> {
    const removed: string[] = [];
    try {
      const dir = getCacheDir();
      if (!(await fs.exists(dir))) {
        return removed;
      }
      const files = await fs.ls(dir, { stats: true });
      const audioFiles = files.filter(
        file =>
          file.type === 'file' && file.filename.endsWith(config.extension),
      );
      if (audioFiles.length <= MAX_CACHE_FILES) {
        return removed;
      }
      audioFiles.sort((left, right) => left.lastModified - right.lastModified);
      const removeCount = audioFiles.length - MAX_CACHE_FILES;
      await Promise.all(
        audioFiles.slice(0, removeCount).map(async file => {
          const path = `${dir}/${file.filename}`;
          await safeUnlink(path);
          removed.push(path);
        }),
      );
    } catch {
      // 清理失败静默：缓存只是加速手段
    }
    return removed;
  }

  /** 清理失败下载留下的文件：仅当路径仍归属本次下载时才删除 */
  async function cleanupFailedDownload(
    path: string,
    entry: DownloadEntry,
  ): Promise<void> {
    if (pathOwners.get(path) === entry) {
      pathOwners.delete(path);
      await safeUnlink(path);
    }
  }

  /** 清理旧缓存并同步内存就绪集合：被删文件不能再走快速命中 */
  function pruneReadyCache(): void {
    pruneCache()
      .then(removed => {
        removed.forEach(path => readyPaths.delete(path));
      })
      .catch(() => {});
  }

  /** 成功下载后的清理检查 */
  function bumpCleanup(): void {
    downloadsSinceClean += 1;
    if (downloadsSinceClean >= CLEANUP_EVERY) {
      downloadsSinceClean = 0;
      pruneReadyCache();
    }
  }

  /** 取消所有在途下载并清空预取队列；旧 promise 会以 cancelled 结算 */
  function cancelPendingDownloads(): void {
    pending.forEach(entry => {
      entry.cancelled = true;
      const task = entry.task;
      if (task) {
        task.cancel().catch(() => {});
      }
    });
    pending.clear();
    // 排队中的预取项一并放行：它们随后命中取消检查，以 cancelled 结算且不再发起请求
    slotWaiters.splice(0).forEach(waiter => waiter.resolve());
  }

  /**
   * 当前句播放期间预加载下一句：只使用已就绪或正在预取的缓存文件，不额外发起下载；
   * 预加载失败静默，不影响当前句播放。
   */
  function preloadNextWhenReady(
    player: TtsPlayerNativeModule,
    nextText: string,
    token: number,
  ): void {
    const preload = (path: string) => {
      if (token !== speakToken || !player.preloadNext) {
        return;
      }
      player.preloadNext(path).catch(() => {});
    };
    const settings = getListenSettings();
    const key = config.buildCacheKey(settings, nextText);
    const path = getCachePath(key);
    if (readyPaths.has(path)) {
      preload(path);
      return;
    }
    // 下一句正在预取：下载完成后再通知原生预加载
    const entry = pending.get(key);
    if (!entry) {
      return;
    }
    entry.promise
      .then(resolvedPath => {
        if (token === speakToken) {
          preload(resolvedPath);
        }
      })
      .catch(() => {});
  }

  /**
   * 确保文本对应的音频文件已存在，返回本地路径。
   * @param urgent 当前句 / 下一句为 true：不参与预取排队，直接下载且可插队
   */
  function ensureFile(text: string, urgent = false): Promise<string> {
    const settings = getListenSettings();
    const key = config.buildCacheKey(settings, text);
    const path = getCachePath(key);
    // 已确认落盘：直接同步命中，省去 fs.exists 异步桥接
    if (readyPaths.has(path)) {
      return Promise.resolve(path);
    }
    const existing = pending.get(key);
    if (existing) {
      // 当前句 / 下一句命中排队中的预取项：插队立即下载
      if (urgent) {
        promoteEntry(existing);
      }
      return existing.promise;
    }

    const entry: DownloadEntry = {
      task: null,
      cancelled: false,
      urgent,
      holdsSlot: false,
      promise: Promise.resolve(''),
    };

    entry.promise = (async () => {
      try {
        // 缓存命中直接返回，不再访问服务
        if (await fs.exists(path)) {
          readyPaths.add(path);
          return path;
        }
        await ensureCacheDir();
        if (entry.cancelled) {
          throw createError('cancelled', '朗读已取消');
        }

        // 预取按 FIFO 等待下载槽；当前句 / 下一句（urgent）直接放行
        await acquireSlot(entry);
        if (entry.cancelled) {
          throw createError('cancelled', '朗读已取消');
        }

        // 开始下载前登记路径归属，供取消/失败时安全清理
        pathOwners.set(path, entry);
        const request = config.buildRequest(settings, text);
        // GET 只传方法与地址；POST 额外带请求头与 JSON 请求体
        const task =
          request.body === undefined
            ? ReactNativeBlobUtil.config({ path }).fetch(
                request.method,
                request.url,
              )
            : ReactNativeBlobUtil.config({ path }).fetch(
                request.method,
                request.url,
                request.headers ?? {},
                request.body,
              );
        entry.task = task;

        let status = 0;
        try {
          const response = await task;
          status = response.respInfo?.status ?? 0;
        } catch (error) {
          await cleanupFailedDownload(path, entry);
          if (entry.cancelled || isCanceledFetchError(error)) {
            throw createError('cancelled', '朗读已取消');
          }
          throw createError(
            'network',
            `无法连接 ${config.serviceName} 服务，请检查服务地址与网络`,
          );
        }

        if (status < 200 || status >= 300) {
          await cleanupFailedDownload(path, entry);
          if (entry.cancelled) {
            throw createError('cancelled', '朗读已取消');
          }
          throw createError(
            'network',
            `${config.serviceName} 服务返回错误（HTTP ${status}）`,
          );
        }

        // 下载成功：清除归属标记并登记就绪路径，文件留给缓存命中使用
        if (pathOwners.get(path) === entry) {
          pathOwners.delete(path);
        }
        readyPaths.add(path);
        bumpCleanup();
        return path;
      } catch (error) {
        if (isTtsError(error)) {
          throw error;
        }
        throw createError('engine', `${config.serviceName} 音频缓存失败`);
      } finally {
        // 无论成功失败都要释放下载槽，让队首预取项继续
        releaseSlot(entry);
        if (pending.get(key) === entry) {
          pending.delete(key);
        }
      }
    })();

    pending.set(key, entry);
    return entry.promise;
  }

  return {
    // 预热：首次调用时后台清理一次超出上限的旧缓存
    async prepare() {
      if (!cleaned) {
        cleaned = true;
        pruneReadyCache();
      }
    },

    // 朗读：确保音频文件就绪后交给原生播放器，并预加载下一句；过期请求不再播放
    async speak(text: string, nextText?: string) {
      const token = ++speakToken;
      // 当前句优先：不等预取队列，命中排队项时插队
      const path = await ensureFile(text, true);
      if (token !== speakToken) {
        throw createError('cancelled', '朗读已取消');
      }
      const player = requirePlayer();
      try {
        const playback = player.playFile(path);
        // 当前句起播后同步预加载下一句，原生播完当前句即可无缝接续
        if (nextText) {
          // 下一句同样优先：仍在预取队列中时插队，下载完成后再交给原生预加载
          promoteQueued(nextText);
          preloadNextWhenReady(player, nextText, token);
        }
        await playback;
      } catch (error) {
        throw normalizePlaybackError(error);
      }
    },

    // 预取：后台把音频下载到缓存（按 FIFO 串行排队），失败静默
    prefetch(text: string) {
      if (!text) {
        return;
      }
      ensureFile(text).catch(() => {});
    },

    // 暂停当前句：保留原生播放器与进度，返回是否成功
    async pause() {
      const player = getPlayerModule();
      if (!player?.pause) {
        return false;
      }
      try {
        return await player.pause();
      } catch {
        return false;
      }
    },

    // 继续当前句：从暂停位置继续播放，返回是否成功
    async resume() {
      const player = getPlayerModule();
      if (!player?.resume) {
        return false;
      }
      try {
        return await player.resume();
      } catch {
        return false;
      }
    },

    // 停止：同步作废朗读与在途下载，再停原生播放器
    async stop() {
      speakToken += 1;
      cancelPendingDownloads();
      const player = getPlayerModule();
      if (!player) {
        return;
      }
      try {
        await player.stop();
      } catch {
        // 忽略：停止是尽力而为
      }
    },
  };
}
