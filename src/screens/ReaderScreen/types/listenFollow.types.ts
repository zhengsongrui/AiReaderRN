/**
 * 听书视窗跟随业务类型
 *
 * - 只服务阅读页的 useListenViewFollow Hook：跟字开关、跨章跟随、同章跟随滚动。
 */

import type { ParsedChapterSpan } from '../../../types/parse.types';
import type { ParagraphLayout } from '../../../types/reader.types';

/** 听书视窗跟随 Hook 入参 */
export type ListenViewFollowInput = {
  /** 是否处于听书模式 */
  listening: boolean;
  /** 播放器当前播放章起点；未开始 / 停止为 null，暂停保留 */
  playingChapterStart: number | null;
  /** 播放器当前播放句序号；不要求与显示章一致 */
  playingSentence: number | null;
  /** 当前显示章内正在朗读的句序号；播放章与显示章不一致时为 null */
  speakingSentence: number | null;
  /** 已封章目录 */
  chapters: ParsedChapterSpan[];
  /** 当前显示章下标 */
  chapterIndex: number;
  /** 当前章段落排版 */
  paragraphs: ParagraphLayout[];
  /** 当前章正文是否加载中 */
  loading: boolean;
  /** 段落是否已在当前可视区内 */
  isParagraphVisible: (paragraphIndex: number) => boolean;
  /** 滚动到目标段落；正文列表未挂载时返回 false */
  scrollToParagraph: (paragraphIndex: number, animated: boolean) => boolean;
  /** 听书自动切章回调：由阅读页导航 Hook 重置定位与进度状态并切换章下标 */
  onSwitchChapter: (targetIndex: number, sentenceIndex: number) => void;
};

/** 听书视窗跟随结果 */
export type ListenViewFollow = {
  /** 是否开启跟字：默认开启，只存在本次页面内存（不落库） */
  followView: boolean;
  /** 切换跟字开关 */
  toggleFollow: () => void;
  /** 是否处于自动跟随滚动中：视窗回调在此期间不写进度 */
  isFollowingScroll: () => boolean;
  /** 解除跟随滚动锁并清掉解锁定时器：用户拖动或离开听书时调用 */
  releaseFollowLock: () => void;
};
