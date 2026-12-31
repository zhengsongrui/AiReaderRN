/**
 * 本机精校 · 无标题自动分章
 *
 * - 只有全文没有任何可识别章节标题时才启用；
 * - 以段落为最小单位顺序累加，达到阈值后在段末切章，章首插入 第N章；
 * - 不足一个阈值不插标题，交给解析器按整书兜底一章；
 * - 已有标题的文本原样返回，不改写作者章节编号。
 *
 * 实现为「行处理器」：喂入时顺手记下是否出现过标题，避免分章前再扫一遍全文。
 */

import { isHeadingLine } from './headingRules';
import { CHAPTER_CHUNK_CHARS } from './polish.constants';
import type {
  ChapterGenerateLinesResult,
  ChapterGenerateResult,
  LineProcessor,
} from './types/polish.types';

/** 自动分章处理器：逐行喂入，finish 返回行数组与插入的标题数量 */
export function createGenerateChaptersProcessor(): LineProcessor<ChapterGenerateLinesResult> {
  /** 输入行（只在无标题时才需要按段落重新组织） */
  const lines: string[] = [];
  /** 全文是否出现过可识别标题：有标题就不改章节结构 */
  let hasHeading = false;

  return {
    push(line: string): void {
      lines.push(line);
      // 命中一次就不再重复判定，省掉后续每行的标题匹配
      if (!hasHeading && isHeadingLine(line)) {
        hasHeading = true;
      }
    },
    finish(): ChapterGenerateLinesResult {
      // 已有任何可识别标题：不改动章节结构
      if (hasHeading) {
        return { lines, insertedChapters: 0 };
      }

      // 只按非空段落累计字数，空行不参与分章
      let totalChars = 0;
      for (const line of lines) {
        if (line.trim().length > 0) {
          totalChars += line.length;
        }
      }

      if (totalChars < CHAPTER_CHUNK_CHARS) {
        return { lines, insertedChapters: 0 };
      }

      const output: string[] = [];
      let chapterNo = 0;
      let chunkChars = 0;

      for (const line of lines) {
        // 空行不参与分章，也不写进分章后的正文
        if (line.trim().length === 0) {
          continue;
        }
        // 当前章累计已够阈值：下一段开始新章
        if (chapterNo === 0 || chunkChars >= CHAPTER_CHUNK_CHARS) {
          chapterNo += 1;
          output.push(`第${chapterNo}章`);
          chunkChars = 0;
        }
        output.push(line);
        chunkChars += line.length;
      }

      return { lines: output, insertedChapters: chapterNo };
    },
  };
}

/** 为无标题文本按段落切章并插入 第N章 标题行 */
export function generateChapters(input: string): ChapterGenerateResult {
  if (input.length === 0) {
    return { text: '', insertedChapters: 0 };
  }

  const processor = createGenerateChaptersProcessor();
  for (const line of input.split('\n')) {
    processor.push(line);
  }
  const { lines, insertedChapters } = processor.finish();

  return { text: lines.join('\n'), insertedChapters };
}
