/**
 * 单书书签 Hook
 *
 * - 挂载时读取本书全部书签，抽屉列表与正文标识共用同一份状态。
 * - 新增后按章节与句序排序，重复收藏直接忽略。
 * - 删除后即时从内存列表移除；写库失败用 Alert 提示。
 */

import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';

import {
  addBookmark as addBookmarkRecord,
  listBookmarks,
  removeBookmark as removeBookmarkRecord,
} from '../../../db/bookmarkRepo';
import type {
  BookmarkInput,
  BookmarkRecord,
} from '../../../types/bookmark.types';
import type { BookmarksResult } from '../types/bookmarks.types';

/** 尚未加载完成或读取失败时复用的空列表 */
const EMPTY_BOOKMARKS: BookmarkRecord[] = [];

/** 按章节与句序升序排列，保证列表顺序与正文一致 */
function sortBookmarks(list: BookmarkRecord[]): BookmarkRecord[] {
  return [...list].sort(
    (a, b) =>
      a.chapterStart - b.chapterStart || a.sentenceIndex - b.sentenceIndex,
  );
}

/** 书签 Hook：按书键读写全部书签 */
export function useBookmarks(bookKey: string): BookmarksResult {
  /** null 表示首次读取中；读取失败按空列表处理 */
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[] | null>(null);

  // 换书时重新读取，避免短暂显示上一本书的书签
  useEffect(() => {
    let active = true;
    setBookmarks(null);

    listBookmarks(bookKey)
      .then(list => {
        if (active) {
          setBookmarks(list);
        }
      })
      .catch(() => {
        if (active) {
          setBookmarks([]);
        }
      });

    return () => {
      active = false;
    };
  }, [bookKey]);

  const addBookmark = useCallback(
    async (input: BookmarkInput) => {
      // 先记录时间，保证写库与内存快照一致
      const createdAt = Date.now();
      try {
        await addBookmarkRecord(bookKey, input);
        setBookmarks(prev => {
          const list = prev ?? [];
          const exists = list.some(
            item =>
              item.chapterStart === input.chapterStart &&
              item.sentenceIndex === input.sentenceIndex,
          );
          if (exists) {
            return list;
          }
          return sortBookmarks([...list, { ...input, createdAt }]);
        });
      } catch {
        Alert.alert('书签保存失败，请稍后重试');
      }
    },
    [bookKey],
  );

  const removeBookmark = useCallback(
    async (chapterStart: number, sentenceIndex: number) => {
      try {
        await removeBookmarkRecord(bookKey, chapterStart, sentenceIndex);
        setBookmarks(prev =>
          prev
            ? prev.filter(
                item =>
                  item.chapterStart !== chapterStart ||
                  item.sentenceIndex !== sentenceIndex,
              )
            : prev,
        );
      } catch {
        Alert.alert('书签删除失败，请稍后重试');
      }
    },
    [bookKey],
  );

  return {
    bookmarks: bookmarks ?? EMPTY_BOOKMARKS,
    ready: bookmarks !== null,
    addBookmark,
    removeBookmark,
  };
}
