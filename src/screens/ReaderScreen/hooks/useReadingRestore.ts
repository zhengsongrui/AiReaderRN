/**
 * 阅读进度恢复与锚点定位 Hook
 *
 * - 进入阅读页时按上次进度定位到“章 + 句”，只执行一次。
 * - 进度恢复与书签跳转共用同一套锚点滚动：段落高度不定，落点是目标句所在段顶部。
 * - 滚动失败重试由 useBodyScroll 负责，本 Hook 只维护恢复流程的开关与目标。
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  clampSentenceIndex,
  findParagraphBySentence,
  paragraphStartSentence,
} from '../../../services/reader/readingAnchor';
import type { ReadingAnchor } from '../../../types/reader.types';
import type {
  ReadingRestore,
  ReadingRestoreInput,
} from '../types/readingRestore.types';

/** 锚点定位后留出的兜底重试窗口（毫秒） */
const RESTORE_WINDOW = 300;

/** 阅读进度恢复与锚点定位 Hook */
export function useReadingRestore({
  readingProgress,
  chapters,
  status,
  chapterIndex,
  paragraphs,
  loading,
  failed,
  userScrolledRef,
  setChapterIndex,
  updateVisibleSentence,
  clearHighlight,
  scrollToParagraph,
  scrollToTop,
  clearPendingScroll,
}: ReadingRestoreInput): ReadingRestore {
  /** 待恢复 / 待跳转的锚点；null 表示没有待执行的定位 */
  const [restoreTarget, setRestoreTarget] = useState<ReadingAnchor | null>(null);
  /** 进度恢复只执行一次 */
  const restoredRef = useRef(false);
  /** 恢复 / 定位期间禁止写入进度，避免被初始可视区覆盖 */
  const restoringRef = useRef(false);

  /** 结束一次定位：解锁进度写入并清理待办目标与滚动重试 */
  const finishRestore = useCallback(() => {
    restoringRef.current = false;
    setRestoreTarget(null);
    clearPendingScroll();
  }, [clearPendingScroll]);

  /** 取消当前恢复：用户主动跳章 / 听书自动切章时调用，之后不再自动回跳 */
  const cancelRestore = useCallback(() => {
    restoredRef.current = true;
    restoringRef.current = false;
    setRestoreTarget(null);
    clearPendingScroll();
  }, [clearPendingScroll]);

  /** 跳到指定锚点：复用恢复流程的定位与进度锁 */
  const jumpToAnchor = useCallback(
    (anchor: ReadingAnchor) => {
      restoredRef.current = true;
      restoringRef.current = true;
      setRestoreTarget(anchor);
      setChapterIndex(anchor.chapterIndex);
      clearPendingScroll();
    },
    [clearPendingScroll, setChapterIndex],
  );

  /**
   * 进度恢复：等进度与章节都就绪后定位目标章。
   *
   * - 只执行一次，避免解析中章节增长时反复跳章；
   * - 优先按章起点匹配；解析中找不到时先等待，避免误跳到最后一章；
   * - 章起点彻底失效（文件被替换）时按章下标夹取。
   */
  useEffect(() => {
    if (restoredRef.current) {
      return;
    }
    if (readingProgress === undefined || chapters.length === 0) {
      return;
    }

    // 进度读取慢于用户操作：用户已经开始阅读，不再回跳
    if (userScrolledRef.current) {
      restoredRef.current = true;
      return;
    }

    // 没有进度：正常从章首开始
    if (!readingProgress) {
      restoredRef.current = true;
      return;
    }

    const byStart = chapters.findIndex(
      item => item.start === readingProgress.chapterStart,
    );
    // 解析中目标章可能尚未封章，先不夹取，等目录继续建立
    if (byStart < 0 && status === 'parsing') {
      return;
    }

    const targetIndex =
      byStart >= 0
        ? byStart
        : Math.min(
            Math.max(readingProgress.chapterIndex, 0),
            chapters.length - 1,
          );

    restoredRef.current = true;
    restoringRef.current = true;
    updateVisibleSentence(0);
    clearHighlight();
    setRestoreTarget({ ...readingProgress, chapterIndex: targetIndex });
    setChapterIndex(targetIndex);
  }, [
    chapters,
    clearHighlight,
    readingProgress,
    setChapterIndex,
    status,
    updateVisibleSentence,
    userScrolledRef,
  ]);

  /**
   * 正文就绪后把目标句序号换算成段落下标并滚动。
   *
   * - 进度恢复与书签跳转共用这一套定位；
   * - 段落高度不定且嵌套句 span 无法精确测量，落点是目标句所在段顶部；
   * - 目标是首段时显式回顶，保证同章书签跳转不会停在旧位置。
   */
  useEffect(() => {
    if (!restoreTarget || chapterIndex !== restoreTarget.chapterIndex) {
      return;
    }
    // 正文读取失败或本章没有段落：结束恢复流程，避免 restoringRef 永久锁住进度与书签
    if (failed || (!loading && paragraphs.length === 0)) {
      finishRestore();
      return;
    }
    if (loading) {
      return;
    }

    const sentenceIndex = clampSentenceIndex(
      paragraphs,
      restoreTarget.sentenceIndex,
    );
    const paragraphIndex = findParagraphBySentence(paragraphs, sentenceIndex);

    // 当前可视句与本段首句对齐，后续收藏操作以落点段首为准
    updateVisibleSentence(paragraphStartSentence(paragraphs, paragraphIndex));

    if (paragraphIndex <= 0) {
      scrollToTop(false);
      finishRestore();
      return;
    }

    if (!scrollToParagraph(paragraphIndex, false)) {
      finishRestore();
      return;
    }

    // 留出兜底重试窗口后再解锁保存；依赖变化 / 卸载时取消未执行的滚动
    const timer = setTimeout(finishRestore, RESTORE_WINDOW);
    return () => {
      clearTimeout(timer);
      clearPendingScroll();
    };
  }, [
    chapterIndex,
    clearPendingScroll,
    failed,
    finishRestore,
    loading,
    paragraphs,
    restoreTarget,
    scrollToParagraph,
    scrollToTop,
    updateVisibleSentence,
  ]);

  return { restoringRef, cancelRestore, jumpToAnchor };
}
