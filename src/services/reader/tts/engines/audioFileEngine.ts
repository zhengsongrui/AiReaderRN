/**
 * 「音频播放」引擎：直接播放已下载的音频文件
 *
 * - 不合成、不写缓存：按句子上下文查 audio_downloads 记录 → 拼文件路径 → 校验存在 → 原生播放。
 * - 缺记录或文件缺失时抛 code 为 'missing' 的错误，由 UI 提示去「音频下载」页下载。
 * - 暂停 / 继续 / 停止委托共享层 ttsPlayerNative，与播放缓存引擎走同一套原生调用。
 * - 不实现 prefetch 与语速调节：文件已固定，预取与语速都没有意义。
 */
import { fs } from 'react-native-blob-util';

import { findSentenceDownload } from '../../../../db/audioDownloadRepo';
import { buildAudioFilePath } from '../../../audio/audioPaths';
import { createTtsError } from '../ttsErrors';
import {
  pauseLocalPlayer,
  playLocalAudioFile,
  resumeLocalPlayer,
  stopLocalPlayer,
} from '../ttsPlayerNative';
import type { TtsEngine, TtsSpeakContext } from '../types/ttsEngine.types';

/** 缺文件提示文案：听书错误弹窗直接展示 */
export const MISSING_AUDIO_MESSAGE =
  '当前句没有已下载的音频，请到「音频下载」页面下载';

/** 创建「音频播放」引擎实例；实例由 ttsClient 缓存，不重复创建 */
export function createAudioFileEngine(): TtsEngine {
  /** 朗读请求号：新 speak 或 stop 时自增，过期请求不再播放 */
  let speakToken = 0;

  return {
    // 无需初始化：原生播放模块在首次播放时按需读取
    async prepare() {
      // 无初始化动作
    },

    /**
     * 播放当前句对应的已下载文件。
     * @param _text 句文本：音频播放只按句子定位取文件，不使用文本
     * @param _nextText 下一句文本：不支持预加载，忽略
     * @param context 当前句定位：缺少时视为没有已下载文件
     */
    async speak(
      _text: string,
      _nextText?: string,
      context?: TtsSpeakContext,
    ) {
      const token = ++speakToken;
      if (!context) {
        throw createTtsError('missing', MISSING_AUDIO_MESSAGE);
      }
      // 先查记录再校验文件：记录与文件都齐才算已下载
      const record = await findSentenceDownload(
        context.bookKey,
        context.chapterStart,
        context.sentenceIndex,
      );
      if (!record) {
        throw createTtsError('missing', MISSING_AUDIO_MESSAGE);
      }
      const path = buildAudioFilePath(
        context.bookKey,
        context.chapterStart,
        context.sentenceIndex,
        record.extension,
      );
      if (!(await fs.exists(path))) {
        throw createTtsError('missing', MISSING_AUDIO_MESSAGE);
      }
      // 查询期间被新请求顶替或 stop：本次不再播放
      if (token !== speakToken) {
        throw createTtsError('cancelled', '朗读已取消');
      }
      await playLocalAudioFile(path);
    },

    // 暂停当前句：保留播放进度，原生层不可用时返回 false
    async pause() {
      return pauseLocalPlayer();
    },

    // 继续当前句：从暂停位置继续播放，原生层不可用时返回 false
    async resume() {
      return resumeLocalPlayer();
    },

    // 停止：作废进行中的朗读请求并停止原生播放器（失败静默）
    async stop() {
      speakToken += 1;
      await stopLocalPlayer();
    },
  };
}
