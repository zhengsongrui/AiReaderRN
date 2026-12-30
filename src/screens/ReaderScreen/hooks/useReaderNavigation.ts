/**
 * 阅读页章节跳转与书签操作 Hook
 *
 * - 统一“目录 / 上一章 / 下一章 / 书签跳转”的语义：目标章一律从章首开始，跳转前清理手势与栏显隐。
 * - 持有抽屉显隐状态；书签跳转高亮由页面持有，供进度恢复与本节操作共用。
 * - 书签按段落收藏：句序号只保存段落首句作为定位锚点，段落下标由排版换算；
 *   读写仍走 useBookmarks，本 Hook 负责段落映射、跳转与摘录编排。
 */

import { useCallback, useMemo, useState } from 'react';
import { Alert } from 'react-native';

import { createBookmarkExcerpt } from '../../../services/reader/bookmarkText';
import {
  findParagraphBySentence,
  paragraphStartSentence,
} from '../../../services/reader/readingAnchor';
import type { BookmarkRecord } from '../../../types/bookmark.types';
import type {
  ReaderNavigation,
  ReaderNavigationInput,
} from '../types/readerNavigation.types';

/** 章节跳转与书签操作 Hook */
export function useReaderNavigation({
  chapters,
  chapterIndex,
  paragraphs,
  bookmarks,
  bookmarksReady,
  addBookmark,
  removeBookmark,
  highlightSentence,
  setHighlightSentence,
  restoringRef,
  userScrolledRef,
  setChapterIndex,
  cancelRestore,
  jumpToAnchor,
  saveAnchor,
  scrollToTop,
  updateVisibleSentence,
  resetGesture,
  resetChrome,
}: ReaderNavigationInput): ReaderNavigation {
  /** 左侧目录抽屉是否显示 */
  const [drawerVisible, setDrawerVisible] = useState(false);

  /** 当前显示章；用于书签集合与跳转校验 */
  const chapter = chapters[chapterIndex];

  /** 打开左侧抽屉 */
  const openDrawer = useCallback(() => setDrawerVisible(true), []);
  /** 关闭左侧抽屉 */
  const closeDrawer = useCallback(() => setDrawerVisible(false), []);

  /**
   * 当前章书签按段落下标分组。
   *
   * 历史书签可能落在段中句，统一映射到所属段落，保证正文标识与切换口径一致。
   */
  const bookmarksByParagraph = useMemo(() => {
    const map = new Map<number, BookmarkRecord[]>();
    if (!chapter || paragraphs.length === 0) {
      return map;
    }
    bookmarks.forEach(item => {
      if (item.chapterStart !== chapter.start) {
        return;
      }
      const paragraphIndex = findParagraphBySentence(
        paragraphs,
        item.sentenceIndex,
      );
      if (paragraphIndex < 0) {
        return;
      }
      const list = map.get(paragraphIndex);
      if (list) {
        list.push(item);
      } else {
        map.set(paragraphIndex, [item]);
      }
    });
    return map;
  }, [bookmarks, chapter, paragraphs]);

  /** 当前章已收藏段落集合：正文下划线 / 图标与操作栏文案都读它 */
  const bookmarkedParagraphIndices = useMemo(
    () => new Set(bookmarksByParagraph.keys()),
    [bookmarksByParagraph],
  );

  /** 跳转前的统一复位：清手势标记、恢复浮栏显示、重置用户拖动标记 */
  const prepareNavigation = useCallback(() => {
    resetGesture();
    resetChrome();
    userScrolledRef.current = false;
  }, [resetChrome, resetGesture, userScrolledRef]);

  /** 把指定章章首作为当前进度立即保存 */
  const saveChapterStart = useCallback(
    (targetIndex: number) => {
      const targetChapter = chapters[targetIndex];
      if (!targetChapter) {
        return;
      }
      saveAnchor({
        chapterStart: targetChapter.start,
        chapterIndex: targetIndex,
        sentenceIndex: 0,
      });
    },
    [chapters, saveAnchor],
  );

  /**
   * 统一的章节跳转入口。
   *
   * - 目录、上一章、下一章都调用这里，目标章一律从章首开始；
   * - 同章跳转不会触发列表重建，因此显式滚回顶部；
   * - 换章依靠 key 变化重建列表，新章天然从顶部开始。
   */
  const jumpToChapter = useCallback(
    (target: number, closeDrawerOnJump = false) => {
      // 换章会重建列表，旧手势的结束回调可能不再触发；先复位手势、浮栏与拖动标记
      prepareNavigation();

      if (closeDrawerOnJump) {
        setDrawerVisible(false);
      }
      if (target < 0 || target >= chapters.length) {
        return;
      }

      // 用户主动跳章：永久取消本次进度恢复，目标章一律从章首开始
      cancelRestore();
      updateVisibleSentence(0);
      setHighlightSentence(null);

      if (target === chapterIndex) {
        scrollToTop(false);
        saveChapterStart(target);
        return;
      }
      setChapterIndex(target);
      saveChapterStart(target);
    },
    [
      cancelRestore,
      chapterIndex,
      chapters,
      prepareNavigation,
      saveChapterStart,
      scrollToTop,
      setChapterIndex,
      setHighlightSentence,
      updateVisibleSentence,
    ],
  );

  /**
   * 听书自动切章：清理手势、恢复流程、拖动标记与高亮后切到播放章。
   * 不走用户跳章入口，避免把自动切章当成用户进度操作。
   */
  const switchChapterForListen = useCallback(
    (targetIndex: number, sentenceIndex: number) => {
      resetGesture();
      cancelRestore();
      userScrolledRef.current = false;
      updateVisibleSentence(sentenceIndex);
      setHighlightSentence(null);
      setChapterIndex(targetIndex);
    },
    [
      cancelRestore,
      resetGesture,
      setChapterIndex,
      setHighlightSentence,
      updateVisibleSentence,
      userScrolledRef,
    ],
  );

  /**
   * 书签定位：跳到指定章指定句并临时高亮。
   *
   * 供抽屉点击书签使用；复用进度恢复的锚点定位与滚动兜底，
   * 目标章未就绪时提示并返回 false。
   */
  const jumpToBookmarkPosition = useCallback(
    (chapterStart: number, sentenceIndex: number): boolean => {
      const targetIndex = chapters.findIndex(
        item => item.start === chapterStart,
      );
      if (targetIndex < 0) {
        Alert.alert('章节尚未就绪', '请稍后再试');
        return false;
      }

      prepareNavigation();
      updateVisibleSentence(sentenceIndex);
      setHighlightSentence(sentenceIndex);
      // 定位与进度保存共用同一份锚点对象，避免两处字段写不一致
      const anchor = { chapterStart, chapterIndex: targetIndex, sentenceIndex };
      jumpToAnchor(anchor);
      saveAnchor(anchor);
      return true;
    },
    [
      chapters,
      jumpToAnchor,
      prepareNavigation,
      saveAnchor,
      setHighlightSentence,
      updateVisibleSentence,
    ],
  );

  /**
   * 收藏 / 取消收藏指定段落。
   *
   * 目标段落由页面按视窗垂直中线换算后传入；摘要取整段文本；
   * 书签未加载完成、正文未就绪或正在定位时不写入；
   * 新增书签不高亮、不滚动，保持当前阅读位置；取消书签清理该段全部书签记录。
   */
  const toggleBookmark = useCallback(
    (paragraphIndex: number) => {
      if (
        !bookmarksReady ||
        !chapter ||
        paragraphs.length === 0 ||
        restoringRef.current
      ) {
        return;
      }

      const paragraph = paragraphs[paragraphIndex];
      if (!paragraph || paragraph.sentences.length === 0) {
        return;
      }

      const paragraphBookmarks = bookmarksByParagraph.get(paragraphIndex) ?? [];
      if (paragraphBookmarks.length > 0) {
        if (
          highlightSentence !== null &&
          paragraphBookmarks.some(
            item => item.sentenceIndex === highlightSentence,
          )
        ) {
          setHighlightSentence(null);
        }
        paragraphBookmarks.forEach(item => {
          removeBookmark(chapter.start, item.sentenceIndex);
        });
        return;
      }

      addBookmark({
        chapterStart: chapter.start,
        // 书签按段落收藏：以段落首句作为跳转锚点，段落本身由排版换算
        sentenceIndex: paragraphStartSentence(paragraphs, paragraphIndex),
        chapterTitle: chapter.title,
        excerpt: createBookmarkExcerpt(paragraph.sentences.join('')),
      });
    },
    [
      addBookmark,
      bookmarksByParagraph,
      bookmarksReady,
      chapter,
      highlightSentence,
      paragraphs,
      removeBookmark,
      restoringRef,
      setHighlightSentence,
    ],
  );

  /**
   * 跳转到书签句。
   *
   * 复用书签定位逻辑；目标章未就绪时保留抽屉并提示。
   */
  const jumpToBookmark = useCallback(
    (bookmark: BookmarkRecord) => {
      const jumped = jumpToBookmarkPosition(
        bookmark.chapterStart,
        bookmark.sentenceIndex,
      );
      // 只有跳转成功才关闭抽屉，章节未就绪时保留列表方便另选
      if (jumped) {
        setDrawerVisible(false);
      }
    },
    [jumpToBookmarkPosition],
  );

  /** 删除书签；若删除的是当前跳转高亮目标，同时清掉高亮 */
  const deleteBookmark = useCallback(
    (bookmark: BookmarkRecord) => {
      if (
        chapter?.start === bookmark.chapterStart &&
        highlightSentence === bookmark.sentenceIndex
      ) {
        setHighlightSentence(null);
      }
      removeBookmark(bookmark.chapterStart, bookmark.sentenceIndex);
    },
    [chapter, highlightSentence, removeBookmark, setHighlightSentence],
  );

  return {
    drawerVisible,
    openDrawer,
    closeDrawer,
    bookmarkedParagraphIndices,
    jumpToChapter,
    switchChapterForListen,
    jumpToBookmark,
    toggleBookmark,
    deleteBookmark,
  };
}
