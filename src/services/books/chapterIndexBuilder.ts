/**
 * 章节识别与索引构建
 *
 * - 只依赖规范化后的文本，不涉及文件读取与页面。
 * - 同时提供一次性接口与增量扫描器：大文件可以边解码边封章，
 *   阅读页不必等整本解析完才能跳已分完的章节。
 */

import type { ParsedChapter } from '../../types/book';

/** 章节标题最大长度：过滤正文中恰好以“第 N 章”开头的长句 */
const MAX_TITLE_LENGTH = 40;

/** 常见中文章节标题与英文章节标题 */
const CHAPTER_TITLE =
  /^(第[0-9一二三四五六七八九十百千万零〇两]+[章节回卷部篇集]|序章|楔子|前言|引子|后记|尾声|番外|大结局|Chapter\s+\d+)/i;

/** 是否是章节标题：非空、足够短、匹配标题规则 */
function isHeading(line: string): boolean {
  return (
    line.length > 0 &&
    line.length <= MAX_TITLE_LENGTH &&
    CHAPTER_TITLE.test(line)
  );
}

/** 增量分章器：喂入文本块，返回本次能够确定的完整章节 */
export type ChapterScanner = {
  /** 喂入一块规范化文本，返回本次封章的完整章节 */
  push(chunk: string): ParsedChapter[];
  /** 文本结束后封最后一章；空文本返回整书兜底一章 */
  finish(): ParsedChapter[];
};

/**
 * 创建增量分章器。
 *
 * - 正在解码的末章不产出：只有遇到下一章标题、或文本结束时才封章。
 * - 标题行被块边界切开时，由行缓冲留到下一块再判断，不会漏章。
 */
export function createChapterScanner(fallbackTitle: string): ChapterScanner {
  // 未处理完的行尾，可能是不完整的一行
  let buffer = '';
  // buffer[0] 在全文中的字符偏移
  let bufferStart = 0;
  // 已喂入的总字符数
  let totalChars = 0;
  // 当前打开的章节：还没等到下一章标题
  let open: { title: string; start: number; contentStart: number } | null = null;
  // 第一个标题出现前是否已有非空白内容
  let hasLeadContent = false;
  // 是否已经出现过标题
  let hasHeading = false;

  /**
   * 处理一行；返回需要封章的章节（没有则返回 null）。
   *
   * @param line 行内容，不含换行符
   * @param lineStart 行首在全文中的字符偏移
   * @param nextLineStart 下一行行首偏移；本行没有换行时为文本末尾
   */
  function feedLine(
    line: string,
    lineStart: number,
    nextLineStart: number,
  ): ParsedChapter | null {
    const title = line.trim();

    if (isHeading(title)) {
      let sealed: ParsedChapter | null = null;
      if (open) {
        sealed = { ...open, end: lineStart };
      } else if (hasLeadContent) {
        // 第一个标题前有正文：单独作为“开篇”
        sealed = { title: '开篇', start: 0, contentStart: 0, end: lineStart };
      }
      hasHeading = true;
      open = { title, start: lineStart, contentStart: nextLineStart };
      return sealed;
    }

    // 标题出现前的非空白内容决定是否需要“开篇”
    if (!hasHeading && /\S/.test(line)) {
      hasLeadContent = true;
    }
    return null;
  }

  return {
    push(chunk: string): ParsedChapter[] {
      const sealed: ParsedChapter[] = [];
      if (chunk.length === 0) {
        return sealed;
      }

      totalChars += chunk.length;
      buffer += chunk;

      // 逐行处理；buffer 尾部没有换行的部分留到下一块
      let consumed = 0;
      for (;;) {
        const newlineIndex = buffer.indexOf('\n', consumed);
        if (newlineIndex === -1) {
          break;
        }
        const chapter = feedLine(
          buffer.slice(consumed, newlineIndex),
          bufferStart + consumed,
          bufferStart + newlineIndex + 1,
        );
        if (chapter) {
          sealed.push(chapter);
        }
        consumed = newlineIndex + 1;
      }

      if (consumed > 0) {
        buffer = buffer.slice(consumed);
        bufferStart += consumed;
      }

      return sealed;
    },

    finish(): ParsedChapter[] {
      const sealed: ParsedChapter[] = [];

      // 最后一行没有换行符，按整行处理，正文起点记为文本末尾
      if (buffer.length > 0) {
        const chapter = feedLine(buffer, bufferStart, totalChars);
        if (chapter) {
          sealed.push(chapter);
        }
        buffer = '';
      }

      if (open) {
        sealed.push({ ...open, end: totalChars });
        open = null;
      } else if (sealed.length === 0) {
        // 没有任何标题：整书兜底一章；空文本时 end 为 0
        sealed.push({
          title: fallbackTitle,
          start: 0,
          contentStart: 0,
          end: totalChars,
        });
      }

      return sealed;
    },
  };
}

/**
 * 根据规范化全文构建章节索引（一次性接口）。
 *
 * 与增量扫描器共用同一套规则，保证两条路径结果完全一致。
 */
export function buildChapterIndex(
  text: string,
  fallbackTitle: string,
): ParsedChapter[] {
  const scanner = createChapterScanner(fallbackTitle);
  return [...scanner.push(text), ...scanner.finish()];
}
