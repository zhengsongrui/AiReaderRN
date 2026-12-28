/**
 * 精校 · 纯函数编排
 *
 * 按固定顺序串联各条纯规则，输出精校正文与统计：
 * 基础清理 → 安全全半角 → 标题修复 → 句中换行合并 → 段落修复 → 无标题自动分章。
 *
 * 句中换行合并必须放在段落修复之前：合并出的超长行由段落修复按句标点重新分段，
 * 才能同时保住「每段不超过上限」与「二次精校幂等」。
 *
 * 规则全部确定性且幂等：对精校结果再执行一次不会产生新的结构变化。
 */

import { buildChapterIndex } from '../../common/parse/chapterIndexBuilder';
import { generateChapters } from './generateChapters';
import { joinSentenceLines } from './joinSentenceLines';
import { normalizeText } from './normalizeText';
import { normalizeWidth } from './normalizeWidth';
import { repairHeadings } from './repairHeadings';
import { repairParagraphs } from './repairParagraphs';
import type {
  PolishOptions,
  PolishTextResult,
} from './types/polish.types';

/** 对原始解码文本执行纯代码精校 */
export function polishText(
  rawText: string,
  fallbackTitle: string,
  options: PolishOptions = {},
): PolishTextResult {
  const cleaned = normalizeText(rawText);
  const width = normalizeWidth(cleaned, options);
  const headings = repairHeadings(width.text);
  // 句中换行合并默认开启，可按需通过 options 关闭
  const lines =
    options.mergeSentenceLines === false
      ? { text: headings.text, joinedLines: 0 }
      : joinSentenceLines(headings.text);
  const paragraphs = repairParagraphs(lines.text);
  const chapters = generateChapters(paragraphs.text);

  const text = chapters.text;
  // 章节数与阅读侧解析器同口径，避免统计与打开后的实际章节不一致
  const chapterCount = buildChapterIndex(text, fallbackTitle).length;
  const totalChars = text.replace(/\n/g, '').length;

  return {
    text,
    stats: {
      totalChars,
      chapterCount,
      insertedChapters: chapters.insertedChapters,
      repairedHeadings: headings.repairedHeadings,
      joinedLines: lines.joinedLines,
      splitParagraphs: paragraphs.splitParagraphs,
      normalizedWidths: width.changes,
    },
  };
}
