/**
 * 听书统一入口：业务层只 import 这个文件
 *
 * 负责三件事：记住当前用哪个引擎、懒创建并缓存引擎实例、把调用原样转发过去。
 * 切换引擎后业务侧无需任何改动，仍调用同样的 speakText / stopTts。
 */
import { createTtsEngine } from './engines';
import type { TtsEngineId } from './engines';
import type { TtsEngine } from './types/ttsEngine.types';

/** 当前引擎 id：本轮只存内存，默认系统语音 */
let engineId: TtsEngineId = 'system';

/** 当前引擎实例：懒创建；切引擎时置空，下次调用按新 id 重建 */
let engine: TtsEngine | null = null;

/**
 * 朗读代次：stopTts / 新 speakText / 切引擎都会自增。
 * speakText 在 prepare 返回后比对代次，过期则不再发声，避免暂停瞬间漏停。
 */
let generation = 0;

/** 构造带 cancelled 错误码的取消错误（与原生 reject 约定一致） */
function createCancelledError(): Error {
  const error = new Error('朗读已取消') as Error & { code?: string };
  error.code = 'cancelled';
  return error;
}

/** 读取当前引擎 id */
export function getTtsEngineId(): TtsEngineId {
  return engineId;
}

/**
 * 切换引擎：先停掉旧引擎再丢弃实例，避免切换后两路一起发声。
 * 设置页以后直接调它即可。
 */
export function setTtsEngine(id: TtsEngineId): void {
  if (id === engineId) {
    return;
  }
  // 作废进行中的准备流程，避免旧引擎在切换后继续发声
  generation += 1;
  engine?.stop();
  engine = null;
  engineId = id;
}

/** 取当前引擎实例，没有就创建 */
function getEngine(): TtsEngine {
  if (!engine) {
    engine = createTtsEngine(engineId);
  }
  return engine;
}

/** 朗读一句：内部串好 prepare + speak，读完 resolve；失败或被打断时 reject */
export async function speakText(text: string): Promise<void> {
  const current = getEngine();
  const myGeneration = ++generation;
  await current.prepare();
  // prepare 期间被 stopTts / 新请求顶替 / 切引擎：本次不再发声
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
 * 预留（本轮只写注释，不实现）：
 * 1. 引擎 id 持久化：设置页保存后读库拿到 id，校验 isTtsEngineId 通过再调 setTtsEngine(id)，
 *    非法或缺失则回落 'system'；
 * 2. 引擎列表渲染：设置页直接遍历 engines/index.ts 的 TTS_ENGINES 取 id 与 label；
 * 3. 预初始化：需要提前热引擎时再加 prepareTts()，内部调 getEngine().prepare()。
 */
