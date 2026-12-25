/**
 * TTS 与音频下载共用错误工具
 *
 * 错误约定：reject 的 Error 上挂 code 字段（不强制自建错误类）
 * - 'cancelled'：被新请求顶替或被 stop 打断 → 上层静默处理；
 * - 'network'：在线合成服务不可用或返回错误；
 * - 'engine'：本地缓存 / 原生播放失败；
 * - 'missing'：音频播放引擎找不到已下载文件 → 提示去下载。
 */

/** 带 code 的约定错误 */
export type TtsError = Error & { code: string };

/** 构造带 code 字段的错误（与 TtsEngine 错误约定一致） */
export function createTtsError(code: string, message: string): TtsError {
  const error = new Error(message) as TtsError;
  error.code = code;
  return error;
}

/** 是否为约定过的错误码 */
export function isTtsError(error: unknown): error is TtsError {
  const code = (error as { code?: string } | null)?.code;
  return (
    code === 'cancelled' ||
    code === 'network' ||
    code === 'engine' ||
    code === 'missing'
  );
}

/** blob-util 取消下载时的错误识别（用于把取消归为静默的 cancelled） */
export function isCanceledFetchError(error: unknown): boolean {
  const name = (error as { name?: string } | null)?.name;
  return name === 'CanceledFetchError';
}
