/**
 * 精校 · 纯函数编排
 *
 * 按固定顺序串联各条纯规则，输出精校正文与统计：
 * 基础清理 → 安全全半角 → 标题修复 → 段落修复 → 无标题自动分章。
 *
 * 规则全部确定性且幂等：对精校结果再执行一次不会产生新的结构变化。
 */

import { buildChapterIndex } from '../../common/parse/chapterIndexBuilder';
import { generateChapters } from './generateChapters';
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
  const paragraphs = repairParagraphs(headings.text);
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
      splitParagraphs: paragraphs.splitParagraphs,
      normalizedWidths: width.changes,
    },
  };
}
