/**
 * 听书模式 Hook（播放器的 React 绑定层）
 *
 * - 播放、连播、跨章推进都在 services/reader/listen/listenPlayer 完成，本 hook 不持有朗读逻辑。
 * - 通过 useSyncExternalStore 订阅播放器状态，按「章对齐」换算成 UI 高亮句序号：
 *   只有播放章起点 === 当前显示章起点时返回句序号，否则返回 null（不对齐、不高亮）。
 * - 离开阅读页时调用 stopListen 清理听书状态与发声。
 */

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { Alert } from 'react-native';

import {
  getListenPlayerState,
  pauseListen,
  playFrom,
  resumeListen,
  startListen,
  stopListen,
  subscribeListenError,
  subscribeListenPlayer,
} from '../../../services/reader/listen/listenPlayer';
import type { ShelfBook } from '../../../types/book.types';
import type { ListenMode } from '../types/listen.types';

/**
 * 听书模式 Hook。
 *
 * @param book 当前书籍：进入听书模式时交给播放器读章正文
 * @param chapterStart 当前显示章起点；-1 表示还没有章节
 */
export function useListenMode(
  book: ShelfBook,
  chapterStart: number,
): ListenMode {
  /** 播放器状态：变化时触发重渲 */
  const state = useSyncExternalStore(
    subscribeListenPlayer,
    getListenPlayerState,
  );

  /** 听书模式下的播放位置：暂停保留、停止清空；未听书时为 null */
  const position = state.listening ? state.position : null;
  /** 播放章起点与播放句序号：视窗跟随据此判断是否跨章并定位 */
  const playingChapterStart = position ? position.chapterStart : null;
  const playingSentence = position ? position.sentenceIndex : null;
  /** 章对齐：只有播放章与当前显示章一致时才高亮，否则 null */
  const speakingSentence =
    position && position.chapterStart === chapterStart
      ? position.sentenceIndex
      : null;

  /** 进入听书模式：从当前章指定句开始连续朗读 */
  const enter = useCallback(
    (startSentence: number) => {
      startListen(book, chapterStart, startSentence);
    },
    [book, chapterStart],
  );

  /** 点击正文某句：打断当前连播并从该句重新开始 */
  const pressSentence = useCallback(
    (sentenceIndex: number) => {
      playFrom(chapterStart, sentenceIndex);
    },
    [chapterStart],
  );

  // 播放器错误文案由 UI 层负责弹窗提示，service 层不直接依赖 Alert
  useEffect(
    () =>
      subscribeListenError(message => {
        Alert.alert('无法朗读', message);
      }),
    [],
  );

  // 离开阅读页时停止发声并清理听书状态
  useEffect(
    () => () => {
      stopListen();
    },
    [],
  );

  return {
    listening: state.listening,
    speakingSentence,
    playingChapterStart,
    playingSentence,
    sheetVisible: state.paused,
    enter,
    pressSentence,
    pause: pauseListen,
    resume: resumeListen,
    stop: stopListen,
  };
}
