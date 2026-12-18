/**
 * 听书模式业务类型
 *
 * - 阅读页听书模式的状态与操作集合：由 useListenMode 产出、ReaderScreen 消费。
 * - 播放与连播逻辑在 services/reader/listen/listenPlayer，本类型只描述 UI 绑定层的结果。
 * - 悬浮暂停按钮与听书设置底部栏只负责展示与上抛事件，不持有朗读状态。
 */

import type { TtsEngineId } from '../../../types/tts.types';

/** 听书模式状态与操作 */
export type ListenMode = {
  /** 是否处于听书模式：true 时隐藏阅读操作栏、正文句子可点击朗读 */
  listening: boolean;
  /**
   * 当前播放句在「当前显示章」内的句序号；仅当播放章起点 === 当前显示章起点时非 null。
   * 播放章与显示章不一致时返回 null（UI 不对齐、不高亮）。
   */
  speakingSentence: number | null;
  /** 播放器当前播放章起点；未开始 / 停止为 null，暂停保留（供视窗跟随跨章判断） */
  playingChapterStart: number | null;
  /** 播放器当前播放句序号；不要求与当前显示章一致；未开始 / 停止为 null，暂停保留 */
  playingSentence: number | null;
  /** 听书设置底部栏是否显示（对应播放器 paused） */
  sheetVisible: boolean;
  /** 当前听书 TTS 引擎 */
  engineId: TtsEngineId;
  /** 当前引擎语速档位：10 = 1.0x */
  speed: number;
  /** 切换当前听书引擎：保存设置，继续播放时由 ttsClient 自动切换发声引擎 */
  changeEngine: (engineId: TtsEngineId) => void;
  /** 调整当前引擎语速档位：写入当前引擎自己的配置 */
  changeSpeed: (speed: number) => void;
  /** 进入听书模式：从当前章指定句开始连续朗读（一般传当前可视区第一句） */
  enter: (startSentence: number) => void;
  /** 点击正文某句：打断当前连播并从该句开始连续朗读 */
  pressSentence: (sentenceIndex: number) => void;
  /** 点击悬浮暂停按钮：挂起当前句（不支持暂停的引擎停止发声）并弹出听书设置底部栏 */
  pause: () => void;
  /** 点击底部栏遮罩 / 返回键：支持续播的引擎从暂停处继续当前句，否则重读当前句并继续连播 */
  resume: () => void;
  /** 点击「停止听书」：停止发声并退出听书模式 */
  stop: () => void;
};

/** 悬浮按钮组属性：上方跟字开关（视窗跟随） + 下方暂停按钮 */
export type ReaderListenButtonProps = {
  /** 底部安全区高度：按钮组据此避开手势条并停在翻章栏上方 */
  bottomInset: number;
  /** 是否开启视窗跟随：true 为跟随，false 为不跟随 */
  following: boolean;
  /** 点击上方跟字按钮：切换跟随 / 不跟随 */
  onToggleFollow: () => void;
  /** 点击下方暂停按钮 */
  onPress: () => void;
};

/** 听书设置底部栏属性 */
export type ReaderListenSheetProps = {
  /** 是否显示 */
  visible: boolean;
  /** 点击遮罩 / Android 返回键：关闭底部栏并继续阅读 */
  onClose: () => void;
  /** 点击「停止听书」 */
  onStop: () => void;
  /** 当前听书 TTS 引擎 */
  engineId: TtsEngineId;
  /** 当前引擎语速档位：10 = 1.0x */
  speed: number;
  /** 切换当前听书引擎 */
  onChangeEngine: (engineId: TtsEngineId) => void;
  /** 调整当前引擎语速档位 */
  onChangeSpeed: (speed: number) => void;
};
