/**
 * 音频管理页数据与操作 Hook
 *
 * - 数据来源：章节列表（解析仓库）、已下载记录与占用（audioLibrary）、队列状态（audioDownloadQueue 订阅）。
 * - 章节总句数按需计算：章节行渲染 / 展开 / 发起下载时请求，页面内串行排版，避免与阅读页争抢单条排版缓存。
 * - 队列修订号变化（有句子下载完成）时自动刷新已下载记录。
 * - 页面卸载时停止试听。
 */

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Alert } from 'react-native';

import { useListenSettings } from '../../../hooks/useListenSettings';
import { loadChapters } from '../../../db/parsedBookRepo';
import {
  abortAll as abortQueueAll,
  cancelSentenceTask as cancelQueueSentence,
  enqueueChapter,
  enqueueSentences,
  getAudioQueueSnapshot,
  pauseAll as pauseQueueAll,
  resumeAll as resumeQueueAll,
  resumeSentence as resumeQueueSentence,
  retrySentence as retryQueueSentence,
  subscribeAudioQueue,
} from '../../../services/audio/audioDownloadQueue';
import {
  countChapterSentences,
  deleteChapterAudio,
  deleteSentenceAudio,
  loadBookAudioOverview,
  previewSentenceAudio,
  stopAudioPreview,
  type BookAudioOverview,
} from '../../../services/audio/audioLibrary';
import { getBookKey } from '../../../services/common/bookKey';
import { setDownloadEngine } from '../../../services/common/listenSettings';
import { loadChapterLayout } from '../../../services/reader/chapterLayoutCache';
import { countSentences } from '../../../services/reader/readingAnchor';
import { isTtsCancelled } from '../../../services/reader/tts/ttsClient';
import type {
  AudioQueueItem,
  AudioSentenceView,
} from '../../../types/audio.types';
import type { ShelfBook } from '../../../types/book.types';
import type { ParsedChapterSpan } from '../../../types/parse.types';
import type { ParagraphLayout } from '../../../types/reader.types';
import type { AudioSourceEngineId } from '../../../types/tts.types';
import type { AudioManagerActions } from '../types/audioManager.types';

/** 批量勾选的句子键：`章起点_句序号` */
function sentenceKey(chapterStart: number, sentenceIndex: number): string {
  return `${chapterStart}_${sentenceIndex}`;
}

/** 从句子键拆出章节起点；非法键返回 null */
function parseSentenceKey(
  key: string,
): { chapterStart: number; sentenceIndex: number } | null {
  const [startText, indexText] = key.split('_');
  const chapterStart = Number(startText);
  const sentenceIndex = Number(indexText);
  if (!Number.isFinite(chapterStart) || !Number.isFinite(sentenceIndex)) {
    return null;
  }
  return { chapterStart, sentenceIndex };
}

/** 音频管理页 Hook：返回页面渲染所需数据与操作集合 */
export function useAudioManager(book: ShelfBook) {
  const bookKey = getBookKey(book.id);
  /** 队列快照：页面通过它显示进度与队列计数 */
  const snapshot = useSyncExternalStore(
    subscribeAudioQueue,
    getAudioQueueSnapshot,
  );
  /** 听书设置：下载引擎选择与参数都复用同一份 */
  const { settings } = useListenSettings();

  /** 章节列表；null 表示还在读取 */
  const [chapters, setChapters] = useState<ParsedChapterSpan[] | null>(null);
  /** 已下载记录与汇总占用；null 表示还在读取 */
  const [overview, setOverview] = useState<BookAudioOverview | null>(null);
  /** 已算出的章节总句数：章节起点 → 总句数 */
  const [chapterTotals, setChapterTotals] = useState<Record<number, number>>(
    {},
  );
  /** 展开的章节起点；null 表示全部收起 */
  const [expandedStart, setExpandedStart] = useState<number | null>(null);
  /** 展开章节的排版；null 表示加载中或未展开 */
  const [expandedLayout, setExpandedLayout] = useState<ParagraphLayout[] | null>(
    null,
  );
  /** 批量选择模式 */
  const [batchMode, setBatchMode] = useState(false);
  /** 已勾选的章节起点（勾章节 = 整章） */
  const [selectedChapters, setSelectedChapters] = useState<number[]>([]);
  /** 已勾选的句子键集合 */
  const [selectedSentences, setSelectedSentences] = useState<string[]>([]);
  /** 正在试听的句子键；null 表示没有在试听 */
  const [previewingKey, setPreviewingKey] = useState<string | null>(null);

  /** 进入批量选择模式 */
  const enterBatchMode = useCallback(() => setBatchMode(true), []);
  /** 退出批量选择模式并清空勾选 */
  const exitBatchMode = useCallback(() => {
    setBatchMode(false);
    setSelectedChapters([]);
    setSelectedSentences([]);
  }, []);

  /** 总句数计算队列：逐章串行 */
  const totalsQueueRef = useRef<ParsedChapterSpan[]>([]);
  /** 是否正在跑总句数计算循环 */
  const totalsRunningRef = useRef(false);
  /** 已请求过的章节起点：避免重复排版 */
  const totalsRequestedRef = useRef<Set<number>>(new Set());

  /** 重新读取已下载记录与占用；读库失败保留上一次数据 */
  const reloadOverview = useCallback(async () => {
    try {
      const next = await loadBookAudioOverview(bookKey);
      setOverview(next);
    } catch {
      // 忽略：下一次操作或修订号变化会重试
    }
  }, [bookKey]);

  // 挂载 / 换书：读取章节列表与已下载记录
  useEffect(() => {
    let cancelled = false;
    loadChapters(bookKey)
      .then(list => {
        if (!cancelled) {
          setChapters(list);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setChapters([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [bookKey]);

  // 首次进入与修订号变化（有句子下载完成）时刷新已下载记录
  useEffect(() => {
    reloadOverview();
  }, [reloadOverview, snapshot.revision]);

  // 离开页面停止试听，避免声音留在后台
  useEffect(
    () => () => {
      stopAudioPreview().catch(() => {});
    },
    [],
  );

  /**
   * 请求计算一章总句数：章节行渲染 / 展开 / 发起下载时调用。
   * 页面内串行排版，避免与阅读页争抢单条目排版缓存；失败允许下次重试。
   */
  const requestChapterTotal = useCallback(
    (chapter: ParsedChapterSpan) => {
      if (totalsRequestedRef.current.has(chapter.start)) {
        return;
      }
      totalsRequestedRef.current.add(chapter.start);
      totalsQueueRef.current.push(chapter);
      if (totalsRunningRef.current) {
        return;
      }
      totalsRunningRef.current = true;
      const run = async () => {
        try {
          while (totalsQueueRef.current.length > 0) {
            const next = totalsQueueRef.current.shift() as ParsedChapterSpan;
            try {
              const total = await countChapterSentences(book, next);
              setChapterTotals(prev =>
                prev[next.start] === total
                  ? prev
                  : { ...prev, [next.start]: total },
              );
            } catch {
              // 排版失败：移出已请求集合，下次渲染或展开可重试
              totalsRequestedRef.current.delete(next.start);
            }
          }
        } finally {
          totalsRunningRef.current = false;
        }
      };
      run().catch(() => {});
    },
    [book],
  );

  // 展开章节时加载排版（句子列表展示 + 顺带算出本章总句数，省一次重复排版）
  useEffect(() => {
    if (expandedStart === null || !chapters) {
      setExpandedLayout(null);
      return;
    }
    const chapter = chapters.find(item => item.start === expandedStart);
    if (!chapter) {
      setExpandedLayout(null);
      return;
    }
    let cancelled = false;
    setExpandedLayout(null);
    loadChapterLayout(book, chapter)
      .then(layout => {
        if (cancelled) {
          return;
        }
        setExpandedLayout(layout);
        const total = countSentences(layout);
        totalsRequestedRef.current.add(chapter.start);
        setChapterTotals(prev =>
          prev[chapter.start] === total
            ? prev
            : { ...prev, [chapter.start]: total },
        );
      })
      .catch(() => {
        if (!cancelled) {
          setExpandedLayout(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [book, chapters, expandedStart]);

  /** 已有下载记录键集合：`章起点_句序号` */
  const recordKeys = useMemo(
    () =>
      new Set(
        (overview?.records ?? []).map(record =>
          sentenceKey(record.chapterStart, record.sentenceIndex),
        ),
      ),
    [overview],
  );

  /** 每个章节已下载句数：章节起点 → 句数 */
  const downloadedByChapter = useMemo(() => {
    const map = new Map<number, number>();
    (overview?.records ?? []).forEach(record => {
      map.set(record.chapterStart, (map.get(record.chapterStart) ?? 0) + 1);
    });
    return map;
  }, [overview]);

  /** 本书队列项：`章起点_句序号` → 队列项 */
  const queueBySentence = useMemo(() => {
    const map = new Map<string, AudioQueueItem>();
    snapshot.items.forEach(item => {
      if (item.bookId === book.id) {
        map.set(sentenceKey(item.chapterStart, item.sentenceIndex), item);
      }
    });
    return map;
  }, [snapshot, book.id]);

  /** 句子展示状态：队列状态优先（重新生成中），其次已下载记录，否则未下载 */
  const getSentenceView = useCallback(
    (chapterStart: number, sentenceIndex: number): AudioSentenceView => {
      const key = sentenceKey(chapterStart, sentenceIndex);
      const queued = queueBySentence.get(key);
      if (queued) {
        return {
          status: queued.state,
          progress: queued.progress,
          error: queued.error,
        };
      }
      if (recordKeys.has(key)) {
        return { status: 'downloaded', progress: 1 };
      }
      return { status: 'none', progress: 0 };
    },
    [queueBySentence, recordKeys],
  );

  /** 展开 / 收起章节 */
  const toggleExpand = useCallback((chapter: ParsedChapterSpan) => {
    setExpandedStart(prev => (prev === chapter.start ? null : chapter.start));
  }, []);

  /** 勾选 / 取消整章：勾选整章时清掉本章逐句勾选，避免同章重复提交 */
  const toggleChapterSelect = useCallback(
    (chapter: ParsedChapterSpan) => {
      if (selectedChapters.includes(chapter.start)) {
        setSelectedChapters(
          selectedChapters.filter(start => start !== chapter.start),
        );
        return;
      }
      setSelectedChapters([...selectedChapters, chapter.start]);
      const prefix = `${chapter.start}_`;
      setSelectedSentences(
        selectedSentences.filter(key => !key.startsWith(prefix)),
      );
    },
    [selectedChapters, selectedSentences],
  );

  /** 勾选 / 取消单句；章节被整章勾选时忽略（整章已覆盖） */
  const toggleSentenceSelect = useCallback(
    (chapter: ParsedChapterSpan, sentenceIndex: number) => {
      if (selectedChapters.includes(chapter.start)) {
        return;
      }
      const key = sentenceKey(chapter.start, sentenceIndex);
      if (selectedSentences.includes(key)) {
        setSelectedSentences(selectedSentences.filter(item => item !== key));
        return;
      }
      setSelectedSentences([...selectedSentences, key]);
    },
    [selectedChapters, selectedSentences],
  );

  /** 全选 / 取消全选章节 */
  const toggleSelectAll = useCallback(() => {
    const list = chapters ?? [];
    const allSelected =
      list.length > 0 &&
      list.every(chapter => selectedChapters.includes(chapter.start));
    if (allSelected) {
      setSelectedChapters([]);
      setSelectedSentences([]);
      return;
    }
    setSelectedChapters(list.map(chapter => chapter.start));
    setSelectedSentences([]);
  }, [chapters, selectedChapters]);

  /** 下载本章：跳过已下载句 */
  const downloadChapter = useCallback(
    (chapter: ParsedChapterSpan) => {
      requestChapterTotal(chapter);
      enqueueChapter(book, chapter).catch(() => {
        Alert.alert('下载失败', '章节正文读取失败，请稍后重试');
      });
    },
    [book, requestChapterTotal],
  );

  /** 删除本章已下载音频：二次确认后删文件与记录 */
  const deleteChapter = useCallback(
    (chapter: ParsedChapterSpan) => {
      Alert.alert('删除本章音频', `确定删除「${chapter.title}」已下载的音频吗？`, [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: () => {
            deleteChapterAudio(book.id, chapter.start)
              .then(() => {
                const prefix = `${chapter.start}_`;
                setSelectedChapters(prev =>
                  prev.filter(start => start !== chapter.start),
                );
                setSelectedSentences(prev =>
                  prev.filter(key => !key.startsWith(prefix)),
                );
                return reloadOverview();
              })
              .catch(() => Alert.alert('删除失败', '请稍后重试'));
          },
        },
      ]);
    },
    [book.id, reloadOverview],
  );

  /** 下载单句 */
  const downloadSentence = useCallback(
    (chapter: ParsedChapterSpan, sentenceIndex: number) => {
      enqueueSentences(book, chapter, [sentenceIndex]).catch(() => {
        Alert.alert('下载失败', '章节正文读取失败，请稍后重试');
      });
    },
    [book],
  );

  /** 重新生成单句：用当前下载引擎与参数覆盖已有文件 */
  const regenerateSentence = useCallback(
    (chapter: ParsedChapterSpan, sentenceIndex: number) => {
      enqueueSentences(book, chapter, [sentenceIndex], { force: true }).catch(
        () => {
          Alert.alert('下载失败', '章节正文读取失败，请稍后重试');
        },
      );
    },
    [book],
  );

  /** 删除单句已下载音频：二次确认 */
  const deleteSentence = useCallback(
    (chapter: ParsedChapterSpan, sentenceIndex: number) => {
      Alert.alert('删除音频', '确定删除这一句已下载的音频吗？', [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: () => {
            deleteSentenceAudio(book.id, chapter.start, sentenceIndex)
              .then(() => reloadOverview())
              .catch(() => Alert.alert('删除失败', '请稍后重试'));
          },
        },
      ]);
    },
    [book.id, reloadOverview],
  );

  /** 试听单句：再次点击同一句停止；其他播放错误弹窗提示（cancelled 静默） */
  const previewSentence = useCallback(
    (chapter: ParsedChapterSpan, sentenceIndex: number) => {
      const key = sentenceKey(chapter.start, sentenceIndex);
      if (previewingKey === key) {
        setPreviewingKey(null);
        stopAudioPreview().catch(() => {});
        return;
      }
      setPreviewingKey(key);
      previewSentenceAudio(book.id, chapter.start, sentenceIndex)
        .catch(error => {
          if (!isTtsCancelled(error)) {
            Alert.alert(
              '无法试听',
              error instanceof Error && error.message ? error.message : '试听失败',
            );
          }
        })
        .finally(() => {
          setPreviewingKey(prev => (prev === key ? null : prev));
        });
    },
    [book.id, previewingKey],
  );

  /** 重试 / 继续 / 取消单句：直接转发到队列 */
  const retrySentence = useCallback(
    (chapter: ParsedChapterSpan, sentenceIndex: number) => {
      retryQueueSentence(book.id, chapter.start, sentenceIndex);
    },
    [book.id],
  );
  const resumeSentence = useCallback(
    (chapter: ParsedChapterSpan, sentenceIndex: number) => {
      resumeQueueSentence(book.id, chapter.start, sentenceIndex);
    },
    [book.id],
  );
  const cancelSentence = useCallback(
    (chapter: ParsedChapterSpan, sentenceIndex: number) => {
      cancelQueueSentence(book.id, chapter.start, sentenceIndex);
    },
    [book.id],
  );

  /** 下载所选：整章按章入队，逐句按章分组入队；完成后退出批量模式 */
  const downloadSelected = useCallback(() => {
    const list = chapters ?? [];
    selectedChapters.forEach(start => {
      const chapter = list.find(item => item.start === start);
      if (chapter) {
        requestChapterTotal(chapter);
        enqueueChapter(book, chapter).catch(() => {});
      }
    });
    const grouped = new Map<number, number[]>();
    selectedSentences.forEach(key => {
      const parsed = parseSentenceKey(key);
      if (!parsed) {
        return;
      }
      const bucket = grouped.get(parsed.chapterStart) ?? [];
      bucket.push(parsed.sentenceIndex);
      grouped.set(parsed.chapterStart, bucket);
    });
    grouped.forEach((indexes, start) => {
      const chapter = list.find(item => item.start === start);
      if (chapter) {
        enqueueSentences(book, chapter, indexes).catch(() => {});
      }
    });
    exitBatchMode();
  }, [
    book,
    chapters,
    exitBatchMode,
    requestChapterTotal,
    selectedChapters,
    selectedSentences,
  ]);

  /** 删除所选：二次确认后逐项删除，完成后退出批量模式 */
  const deleteSelected = useCallback(() => {
    const chapterCount = selectedChapters.length;
    const sentenceCount = selectedSentences.length;
    if (chapterCount === 0 && sentenceCount === 0) {
      return;
    }
    Alert.alert(
      '删除所选音频',
      `确定删除所选 ${chapterCount} 章 / ${sentenceCount} 句的已下载音频吗？`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: () => {
            const tasks: Promise<void>[] = [];
            selectedChapters.forEach(start => {
              tasks.push(deleteChapterAudio(book.id, start));
            });
            selectedSentences.forEach(key => {
              const parsed = parseSentenceKey(key);
              if (parsed) {
                tasks.push(
                  deleteSentenceAudio(
                    book.id,
                    parsed.chapterStart,
                    parsed.sentenceIndex,
                  ),
                );
              }
            });
            Promise.all(tasks)
              .then(() => {
                exitBatchMode();
                return reloadOverview();
              })
              .catch(() => Alert.alert('删除失败', '请稍后重试'));
          },
        },
      ],
    );
  }, [
    book.id,
    exitBatchMode,
    reloadOverview,
    selectedChapters,
    selectedSentences,
  ]);

  /** 切换下载引擎：只影响之后的下载与重新生成 */
  const changeDownloadEngine = useCallback((engineId: AudioSourceEngineId) => {
    setDownloadEngine(engineId).catch(() => {});
  }, []);

  /** 页面操作集合：引用变化不影响子组件行为，统一在这里组装 */
  const actions = useMemo<AudioManagerActions>(
    () => ({
      toggleExpand,
      toggleChapterSelect,
      toggleSentenceSelect,
      toggleSelectAll,
      downloadChapter,
      deleteChapter,
      downloadSentence,
      regenerateSentence,
      deleteSentence,
      previewSentence,
      retrySentence,
      resumeSentence,
      cancelSentence,
      downloadSelected,
      deleteSelected,
      pauseAll: pauseQueueAll,
      resumeAll: resumeQueueAll,
      abortAll: abortQueueAll,
    }),
    [
      toggleExpand,
      toggleChapterSelect,
      toggleSentenceSelect,
      toggleSelectAll,
      downloadChapter,
      deleteChapter,
      downloadSentence,
      regenerateSentence,
      deleteSentence,
      previewSentence,
      retrySentence,
      resumeSentence,
      cancelSentence,
      downloadSelected,
      deleteSelected,
    ],
  );

  return {
    chapters,
    overview,
    chapterTotals,
    expandedStart,
    expandedLayout,
    batchMode,
    enterBatchMode,
    exitBatchMode,
    selectedChapters,
    selectedSentences,
    previewingKey,
    downloadEngineId: settings.downloadEngineId,
    changeDownloadEngine,
    queueCounts: snapshot.counts,
    downloadedByChapter,
    getSentenceView,
    requestChapterTotal,
    isChapterSelected: (chapterStart: number) =>
      selectedChapters.includes(chapterStart),
    isSentenceSelected: (chapterStart: number, sentenceIndex: number) =>
      selectedChapters.includes(chapterStart) ||
      selectedSentences.includes(sentenceKey(chapterStart, sentenceIndex)),
    actions,
  };
}
