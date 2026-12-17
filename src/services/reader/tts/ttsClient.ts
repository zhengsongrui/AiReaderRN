/**
 * 听书统一入口：业务层只 import 这个文件
 *
 * 负责三件事：懒创建并缓存引擎实例、串好 prepare + speak、用朗读代次防止过期请求发声。
 * 目前固定使用系统语音引擎；以后接入多引擎时在 engines/index.ts 扩展工厂即可，业务侧无需改动。
 */
import { createTtsEngine } from './engines';
import type { TtsEngine } from './types/ttsEngine.types';

/** 当前引擎实例：懒创建；null 表示尚未创建 */
let engine: TtsEngine | null = null;

/**
 * 朗读代次：stopTts / 新 speakText 都会自增。
 * speakText 在 prepare 返回后比对代次，过期则不再发声，避免暂停瞬间漏停。
 */
let generation = 0;

/** 构造带 cancelled 错误码的取消错误（与原生 reject 约定一致） */
function createCancelledError(): Error {
  const error = new Error('朗读已取消') as Error & { code?: string };
  error.code = 'cancelled';
  return error;
}

/** 取当前引擎实例，没有就创建 */
function getEngine(): TtsEngine {
  if (!engine) {
    engine = createTtsEngine();
  }
  return engine;
}

/** 朗读一句：内部串好 prepare + speak，读完 resolve；失败或被打断时 reject */
export async function speakText(text: string): Promise<void> {
  const current = getEngine();
  const myGeneration = ++generation;
  await current.prepare();
  // prepare 期间被 stopTts / 新请求顶替：本次不再发声
  if (myGeneration !== generation) {
    throw createCancelledError();
  }
  await current.speak(text);
}

/** 立即停止发声并作废进行中的准备流程；引擎 stop 不 reject */
export async function stopTts(): Promise<void> {
  generation += 1;
  await engine?.stop();
}

/** 判断一次失败是否只是「被打断」（被新请求顶替或主动停止），上层据此静默处理 */
export function isTtsCancelled(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'cancelled';
}

/*
 * 后续接入点（本轮不实现）：
 * 1. 多引擎切换：设置页保存引擎 id 后，在此记录当前 id 并重建引擎实例（先停旧引擎）；
 * 2. 预初始化：需要提前热引擎时再导出 prepareTts()。
 */
