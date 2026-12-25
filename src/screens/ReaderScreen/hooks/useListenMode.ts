/**
 * 听书模式 Hook（播放器的 React 绑定层）
 *
 * - 播放、连播、跨章推进都在 services/reader/listen/listenPlayer 完成，本 hook 不持有朗读逻辑。
 * - 通过 useSyncExternalStore 订阅播放器状态，按「章对齐」换算成 UI 高亮句序号：
 *   只有播放章起点 === 当前显示章起点时返回句序号，否则返回 null（不对齐、不高亮）。
 * - 离开阅读页时调用 stopListen 清理听书状态与发声。
 */

import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { Alert } from 'react-native';

import { useListenSettings } from '../../../hooks/useListenSettings';
import type { RootStackParamList } from '../../../navigation/types/navigation.types';
import {
  engineSpeedPatch,
  getEngineSpeed,
} from '../../../services/common/listenSettings';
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
import type { TtsEngineId } from '../../../types/tts.types';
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
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  /** 听书设置：当前引擎与各引擎参数，与设置页共用同一份数据 */
  const {
    settings: listenSettings,
    setEngine: saveEngine,
    updateSettings,
  } = useListenSettings();
  /** 当前听书引擎 */
  const engineId = listenSettings.engineId;
  /** 当前引擎语速档位：按引擎取各自保存的语速 */
  const speed = getEngineSpeed(listenSettings, engineId);

  /** 切换当前听书引擎：立即保存设置；下次朗读或继续时由 ttsClient 自动切换发声引擎 */
  const changeEngine = useCallback(
    (nextEngineId: TtsEngineId) => {
      saveEngine(nextEngineId);
    },
    [saveEngine],
  );

  /** 调整当前引擎语速：写入当前引擎自己的语速字段 */
  const changeSpeed = useCallback(
    (nextSpeed: number) => {
      updateSettings(engineSpeedPatch(engineId, nextSpeed));
    },
    [engineId, updateSettings],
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

  // 播放器错误由 UI 层负责弹窗提示，service 层不直接依赖 Alert；
  // 音频播放缺已下载文件时提供「去下载」直接跳到本书音频管理页
  useEffect(
    () =>
      subscribeListenError(info => {
        if (info.code !== 'missing') {
          Alert.alert('无法朗读', info.message);
          return;
        }
        const targetBook = info.book ?? book;
        Alert.alert('无法朗读', info.message, [
          { text: '取消', style: 'cancel' },
          {
            text: '去下载',
            onPress: () =>
              navigation.navigate('AudioManager', { book: targetBook }),
          },
        ]);
      }),
    [book, navigation],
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
    engineId,
    speed,
    changeEngine,
    changeSpeed,
    enter,
    pressSentence,
    pause: pauseListen,
    resume: resumeListen,
    stop: stopListen,
  };
}
