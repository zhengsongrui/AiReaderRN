/**
 * 当前章正文加载 Hook
 *
 * - 把“按章节读正文排版 → 保存快照 → 派生 loading / failed / paragraphs”的逻辑从阅读页抽出。
 * - 正文读取与排版走共享缓存，听书播放器读同一章时不会重复读盘。
 * - 快照与章起点绑定：换章后第一帧即按加载中处理，不会短暂串显上一章正文。
 */

import { useEffect, useState } from 'react';

import { loadChapterLayout } from '../../../services/reader/chapterLayoutCache';
import type { ShelfBook } from '../../../types/book.types';
import type { ParsedChapterSpan } from '../../../types/parse.types';
import type {
  ChapterContentResult,
  ChapterContentSnapshot,
} from '../types/chapterContent.types';

/**
 * 订阅并加载指定章节的段落排版。
 *
 * @param book 当前书籍
 * @param chapter 当前章；undefined 表示还没有可读章节
 */
export function useChapterContent(
  book: ShelfBook,
  chapter: ParsedChapterSpan | undefined,
): ChapterContentResult {
  /** 已加载排版快照；不属于当前章时一律按加载中渲染 */
  const [content, setContent] = useState<ChapterContentSnapshot | null>(null);

  /** 章起点作为当前章身份；没有章节时用 -1 */
  const chapterKey = chapter?.start ?? -1;

  // 已封章对象在状态里引用不变，因此这个副作用只在换章或该章首次可读时触发
  useEffect(() => {
    if (!chapter) {
      return;
    }
    // active 用于丢弃换章 / 卸载后返回的旧结果
    let active = true;
    loadChapterLayout(book, chapter)
      .then(paragraphs => {
        if (active) {
          setContent({
            chapterStart: chapter.start,
            paragraphs,
            failed: false,
          });
        }
      })
      .catch(() => {
        if (active) {
          setContent({
            chapterStart: chapter.start,
            paragraphs: null,
            failed: true,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [book, chapter]);

  // 快照必须属于当前章：换章后的第一帧就显示加载中，不会短暂串章
  const contentReady = content?.chapterStart === chapterKey;
  const loading = chapter != null && !contentReady;
  const failed = contentReady ? content?.failed === true : false;
  const paragraphs = contentReady ? content?.paragraphs ?? [] : [];

  return { paragraphs, loading, failed };
}
