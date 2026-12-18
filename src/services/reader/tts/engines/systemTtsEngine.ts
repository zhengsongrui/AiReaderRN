/**
 * 系统 TTS 引擎适配层（Android 原生 TextToSpeech）
 *
 * 职责：把 NativeModules.Tts 的 init / speak / stop 翻译成统一 TtsEngine 接口。
 * 初始化做成实例级幂等，失败后允许重试（例如用户去系统设置装完中文语音数据回来）。
 * 约定：统一入口 ttsClient 保证先 prepare 再 speak，speak 内部不再重复初始化。
 *
 * 归属：只在阅读页使用，放在阅读目录下。
 */
import { NativeModules } from 'react-native';

import { clampTtsSpeed, getListenSettings } from '../../../common/listenSettings';
import type { TtsEngine } from '../types/ttsEngine.types';

/** 原生模块调用签名，与 TtsModule.kt 的 @ReactMethod 一一对应 */
type TtsNativeModule = {
  init(): Promise<void>;
  speak(text: string, rate: number, nextText: string | null): Promise<void>;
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

/** 取原生模块；缺失时抛出统一提示 */
function requireModule(): TtsNativeModule {
  if (!ttsModule) {
    throw new Error(MISSING_MODULE_MESSAGE);
  }
  return ttsModule;
}

/** 创建系统 TTS 引擎实例；实例由 ttsClient 缓存，不重复创建 */
export function createSystemTtsEngine(): TtsEngine {
  /** 进行中的初始化：成功后保留已完成的 Promise，失败置空以便重试 */
  let preparing: Promise<void> | null = null;

  return {
    // 初始化：并发调用共用同一次 init，成功后不再重复
    async prepare() {
      const tts = requireModule();
      if (!preparing) {
        preparing = tts.init().catch((error: unknown) => {
          preparing = null;
          throw error;
        });
      }
      await preparing;
    },

    // 朗读：初始化由 prepare 保证；语速按当前设置换算（10 = 1.0x）；
    // nextText 交给原生用 QUEUE_ADD 预排，实现句间连续播放
    async speak(text: string, nextText?: string) {
      const rate = clampTtsSpeed(getListenSettings().systemSpeed) / 10;
      await requireModule().speak(text, rate, nextText ?? null);
    },

    // 停止：尽力而为，不抛错
    async stop() {
      if (!ttsModule) {
        return;
      }
      try {
        await ttsModule.stop();
      } catch {
        // 忽略：停止是尽力而为
      }
    },
  };
}
