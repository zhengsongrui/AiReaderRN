/**
 * 音频合成请求落盘（播放缓存与音频下载共用）
 *
 * - 只负责：按请求描述发起 GET / POST、把响应写入指定路径、把错误归一为 cancelled / network。
 * - 不负责：缓存键、请求去重、排队、临时文件重命名与写库，这些由调用方按自身场景处理。
 * - 播放缓存（localAudioEngine）与下载队列（audioDownloadQueue）共用这一份实现，
 *   合成协议或错误约定变化时只需要改这里。
 */
import ReactNativeBlobUtil from 'react-native-blob-util';

import { createTtsError, isCanceledFetchError } from './ttsErrors';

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

/** 可取消的下载任务：只依赖 blob-util 返回任务的 cancel 方法 */
export type CancelableDownloadTask = {
  cancel: (callback?: (reason?: unknown) => void) => Promise<void>;
  /** 下载进度回调：blob-util 任务提供；测试桩可能没有，调用前需判断 */
  progress?: (
    options: { count?: number; interval?: number },
    callback: (received: number, total: number) => void,
  ) => void;
};

/** 一次落盘请求的句柄 */
export type AudioFetchHandle = {
  /** 底层下载任务：请求发出后可用，供取消；测试桩可能没有 cancel */
  task: CancelableDownloadTask | null;
  /** 请求完成（2xx 且文件已写满）或失败（code 为 cancelled / network） */
  promise: Promise<void>;
};

/**
 * 发起合成请求并把音频写入 destPath。
 *
 * 只做「发请求 + 写文件 + 归一错误」：成功仅表示文件已写满，
 * 失败时由调用方清理被写入的文件（缓存清理或删除 .part）。
 * @param request 合成请求描述
 * @param destPath 目标文件路径（blob-util 直接写入该路径）
 * @param serviceName 错误文案里的服务名，如 CloneTTS / 语气 TTS
 */
export function startAudioFetch(
  request: LocalAudioRequest,
  destPath: string,
  serviceName: string,
): AudioFetchHandle {
  const handle: AudioFetchHandle = { task: null, promise: Promise.resolve() };

  handle.promise = (async () => {
    // GET 只传方法与地址；POST 额外带请求头与 JSON 请求体
    const task =
      request.body === undefined
        ? ReactNativeBlobUtil.config({ path: destPath }).fetch(
            request.method,
            request.url,
          )
        : ReactNativeBlobUtil.config({ path: destPath }).fetch(
            request.method,
            request.url,
            request.headers ?? {},
            request.body,
          );
    handle.task = task as CancelableDownloadTask;

    let status = 0;
    try {
      const response = await task;
      status = response.respInfo?.status ?? 0;
    } catch (error) {
      if (isCanceledFetchError(error)) {
        throw createTtsError('cancelled', '音频请求已取消');
      }
      throw createTtsError(
        'network',
        `无法连接 ${serviceName} 服务，请检查服务地址与网络`,
      );
    }

    if (status < 200 || status >= 300) {
      throw createTtsError(
        'network',
        `${serviceName} 服务返回错误（HTTP ${status}）`,
      );
    }
  })();

  return handle;
}
