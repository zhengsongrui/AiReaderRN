/**
 * 系统 TTS 的 JS 层封装（仅 Android）
 *
 * 职责：把原生模块的 init / speak / stop 收敛成三个函数，初始化做成进程级幂等，
 * 失败后允许重试（例如用户去系统设置装完中文语音数据再回来）。
 *
 * 归属：只在阅读页使用，放在阅读目录下。
 */
import { NativeModules } from 'react-native';

/** 原生模块调用签名，与 TtsModule.kt 的 @ReactMethod 一一对应 */
type TtsNativeModule = {
  init(): Promise<void>;
  speak(text: string): Promise<void>;
  stop(): Promise<void>;
};

/**
 * 取原生模块：普通模块走 NativeModules。
 * app 自带的 TurboModule 在本机 RN 0.87 bridgeless 下 JS 侧取不到句柄，因此改用普通模块；
 * 模块名必须与 TtsModule.kt 的 NAME 一致。
 */
const ttsModule: TtsNativeModule | null =
  (NativeModules as { Tts?: TtsNativeModule }).Tts ?? null;

/** 原生模块缺失时的提示：改过原生代码必须重装 App，Reload 无效 */
const MISSING_MODULE_MESSAGE =
  '未找到系统朗读模块（Tts）。原生代码改动后需要重新安装 App：npx react-native run-android。';

/** 进行中的初始化：成功后保留已完成的 Promise，失败置空以便重试 */
let preparing: Promise<void> | null = null;

/** 确保引擎已初始化：并发调用共用同一次 init */
async function ensureReady(): Promise<TtsNativeModule> {
  if (!ttsModule) {
    throw new Error(MISSING_MODULE_MESSAGE);
  }
  if (!preparing) {
    preparing = ttsModule.init().catch((error: unknown) => {
      preparing = null;
      throw error;
    });
  }
  await preparing;
  return ttsModule;
}

/** 朗读一句：读完 resolve；失败或被打断时抛原生错误（带 code） */
export async function speakText(text: string): Promise<void> {
  const tts = await ensureReady();
  await tts.speak(text);
}

/** 立即停止发声：尽力而为，失败不打断上层流程 */
export async function stopTts(): Promise<void> {
  if (!ttsModule) {
    return;
  }
  try {
    await ttsModule.stop();
  } catch {
    // 忽略：停止是尽力而为
  }
}

/** 判断一次失败是否只是「被打断」（被新请求顶替或主动停止），上层据此静默处理 */
export function isTtsCancelled(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'cancelled';
}
