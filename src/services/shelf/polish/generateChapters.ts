/**
 * 精校 · 无标题自动分章
 *
 * - 只有全文没有任何可识别章节标题时才启用；
 * - 以段落为最小单位顺序累加，达到阈值后在段末切章，章首插入 第N章；
 * - 不足一个阈值不插标题，交给解析器按整书兜底一章；
 * - 已有标题的文本原样返回，不改写作者章节编号。
 */

import { isHeadingLine } from './headingRules';
import { CHAPTER_CHUNK_CHARS } from './polish.constants';
import type { ChapterGenerateResult } from './types/polish.types';

/** 为无标题文本按段落切章并插入 第N章 标题行 */
export function generateChapters(input: string): ChapterGenerateResult {
  if (input.length === 0) {
    return { text: '', insertedChapters: 0 };
  }

  const lines = input.split('\n');

  // 已有任何可识别标题：不改动章节结构
  if (lines.some(line => isHeadingLine(line))) {
    return { text: input, insertedChapters: 0 };
  }

  // 只按非空段落累计字数，空行不参与分章
  const paragraphs = lines.filter(line => line.trim().length > 0);
  const totalChars = paragraphs.reduce((sum, line) => sum + line.length, 0);

  if (totalChars < CHAPTER_CHUNK_CHARS) {
    return { text: input, insertedChapters: 0 };
  }

  const output: string[] = [];
  let chapterNo = 0;
  let chunkChars = 0;

  for (const paragraph of paragraphs) {
    // 当前章累计已够阈值：下一段开始新章
    if (chapterNo === 0 || chunkChars >= CHAPTER_CHUNK_CHARS) {
      chapterNo += 1;
      output.push(`第${chapterNo}章`);
      chunkChars = 0;
    }
    output.push(paragraph);
    chunkChars += paragraph.length;
  }

  return { text: output.join('\n'), insertedChapters: chapterNo };
}
