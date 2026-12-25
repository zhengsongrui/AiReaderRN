/**
 * 听书统一入口：业务层只 import 这个文件
 *
 * 负责懒创建并缓存当前引擎、设置切换时停旧建新、串好 prepare + speak、
 * 用朗读代次防止过期请求发声，并暴露预热、预取、暂停与继续入口。
 */
import { formatEmotionVector } from '../../common/emotionTtsSettings';
import { getListenSettings } from '../../common/listenSettings';
import type { TtsEngineId } from '../../../types/tts.types';
import { createTtsEngine } from './engines';
import type { TtsEngine, TtsSpeakContext } from './types/ttsEngine.types';

/** 当前引擎实例：懒创建；null 表示尚未创建 */
let engine: TtsEngine | null = null;

/** 当前引擎实例对应的 engineId：设置变化时据此停旧建新 */
let engineId: TtsEngineId | null = null;

/**
 * 朗读代次：stopTts / 新 speakText 都会自增。
 * speakText 在 prepare 返回后比对代次，过期则不再发声，避免暂停瞬间漏停。
 */
let generation = 0;

/** 暂停时的音频配置快照：配置变化后旧音频作废，继续时需重新朗读当前句 */
let pausedSnapshot: string | null = null;

/** 暂停/继续操作代次：期间被停止或新朗读打断时，过期操作不再生效 */
let pauseSeq = 0;

/** 影响发声结果的配置快照（不含预取句数）：比较一致才允许继续原音频 */
function audioSettingsSnapshot(): string {
  const settings = getListenSettings();
  return [
    settings.engineId,
    settings.systemSpeed,
    settings.cloneBaseUrl.replace(/\/+$/, ''),
    settings.cloneVoice.trim(),
    settings.cloneSpeed,
    // 语气 TTS：地址、音色、语速、情感参数任一变化都需要重新合成，不能沿用暂停的旧音频
    settings.emotionBaseUrl.replace(/\/+$/, ''),
    settings.emotionVoice.trim(),
    settings.emotionSpeed,
    settings.emotionMode,
    settings.emotionAlpha,
    settings.emotionAudioPrompt.trim(),
    formatEmotionVector(settings.emotionVector),
    settings.emotionText.trim(),
  ].join('|');
}

/** 构造带 cancelled 错误码的取消错误（与原生 reject 约定一致） */
function createCancelledError(): Error {
  const error = new Error('朗读已取消') as Error & { code?: string };
  error.code = 'cancelled';
  return error;
}

/** 取当前引擎实例；设置里的 engineId 变化时先停旧实例再重建 */
function getEngine(): TtsEngine {
  const nextEngineId = getListenSettings().engineId;
  if (!engine || engineId !== nextEngineId) {
    if (engine) {
      // 切换引擎：递增代次作废旧引擎在 prepare 阶段的请求，避免恢复后仍调用旧引擎发声
      generation += 1;
      pauseSeq += 1;
      pausedSnapshot = null;
      // 旧引擎停止不阻塞调用方；旧请求会以 cancelled 结算
      engine.stop().catch(() => {});
    }
    engine = createTtsEngine(nextEngineId);
    engineId = nextEngineId;
  }
  return engine;
}

/**
 * 朗读一句：内部串好 prepare + speak，读完 resolve；失败或被打断时 reject。
 * context 为当前句定位，只有「音频播放」引擎需要它来定位已下载文件。
 */
export async function speakText(
  text: string,
  nextText?: string,
  context?: TtsSpeakContext,
): Promise<void> {
  // 新朗读开始：旧的暂停续播状态一律作废
  pauseSeq += 1;
  pausedSnapshot = null;
  const current = getEngine();
  const myGeneration = ++generation;
  await current.prepare();
  // prepare 期间被 stopTts / 新请求顶替：本次不再发声
  if (myGeneration !== generation) {
    throw createCancelledError();
  }
  await current.speak(text, nextText, context);
}

/** 预热当前引擎：提前初始化系统 TTS；失败静默，真正朗读时会再次尝试 */
export async function prepareTts(): Promise<void> {
  try {
    await getEngine().prepare();
  } catch {
    // 预热失败静默：具体错误由 speakText 按正常流程提示
  }
}

/** 预取一句音频：只准备文件不发声；引擎不支持预取或失败时静默忽略 */
export function prefetchText(text: string): void {
  if (!text) {
    return;
  }
  const current = getEngine();
  if (!current.prefetch) {
    return;
  }
  try {
    current.prefetch(text);
  } catch {
    // 预取失败静默：真正朗读到该句时会按正常流程处理
  }
}

/**
 * 尝试暂停当前句并保留播放进度。
 * 返回 true 表示引擎已暂停且音频配置未变时可在原位置继续；false 时调用方按停止处理。
 */
export async function pauseTts(): Promise<boolean> {
  const current = engine;
  if (!current?.pause) {
    return false;
  }
  // 在暂停完成前记录配置：期间即使设置被修改，快照仍对应正在播放的音频
  const snapshot = audioSettingsSnapshot();
  const myPause = ++pauseSeq;
  try {
    const paused = await current.pause();
    // 暂停期间被停止 / 新朗读 / 再次暂停打断：不放行续播
    if (!paused || myPause !== pauseSeq) {
      return false;
    }
    pausedSnapshot = snapshot;
    return true;
  } catch {
    return false;
  }
}

/**
 * 从暂停处继续当前句。
 * 暂停期间配置变化、引擎切换或恢复失败时返回 false，调用方应从头重读当前句。
 */
export async function resumeTts(): Promise<boolean> {
  const current = engine;
  const snapshot = pausedSnapshot;
  pausedSnapshot = null;
  const myResume = ++pauseSeq;
  if (!current?.resume || snapshot === null) {
    return false;
  }
  // 暂停期间切换引擎或修改音频配置：旧音频作废，交由调用方重读当前句
  if (
    getListenSettings().engineId !== engineId ||
    audioSettingsSnapshot() !== snapshot
  ) {
    await stopTts();
    return false;
  }
  try {
    const resumed = await current.resume();
    // 恢复期间被停止 / 新朗读打断：按未恢复处理
    if (myResume !== pauseSeq) {
      return false;
    }
    if (!resumed) {
      await stopTts();
    }
    return resumed;
  } catch {
    await stopTts();
    return false;
  }
}

/** 立即停止发声并作废进行中的准备流程与暂停态；引擎 stop 不 reject */
export async function stopTts(): Promise<void> {
  generation += 1;
  pauseSeq += 1;
  pausedSnapshot = null;
  await engine?.stop();
}

/** 判断一次失败是否只是「被打断」（被新请求顶替或主动停止），上层据此静默处理 */
export function isTtsCancelled(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'cancelled';
}
