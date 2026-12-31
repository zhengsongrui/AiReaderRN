/**
 * 本机精校 · 异步编排
 *
 * 按固定顺序串联各条规则，输出精校正文与统计：
 * 基础清理 → 安全全半角 → 标题修复 → 句中换行合并 → 段落修复 → 无标题自动分章。
 *
 * 编排为异步分片：每条规则按字符批 / 行批切片，片间让出主线程并上报进度，
 * 因此大文件精校也不会长时间占满 JS 线程导致页面卡死；取消在分片边界生效。
 *
 * 数据在整条流水线里保持「行数组」形态，最后只 join 一次：
 * 不再为每条规则复制一份整本字符串，内存峰值从 6~8 份全文降到 1 份行数组。
 *
 * 句中换行合并必须放在段落修复之前：合并出的超长行由段落修复按句标点重新分段，
 * 才能同时保住「每段不超过上限」与「二次精校幂等」。
 * 规则全部确定性且幂等：对精校结果再执行一次不会产生新的结构变化。
 */

import { createChapterScanner } from '../../common/parse/chapterIndexBuilder';
import { createGenerateChaptersProcessor } from './generateChapters';
import { createJoinSentenceLinesProcessor } from './joinSentenceLines';
import { createNormalizeTextProcessor } from './normalizeText';
import { createNormalizeWidthProcessor } from './normalizeWidth';
import { createRepairHeadingsProcessor } from './repairHeadings';
import { createRepairParagraphsProcessor } from './repairParagraphs';
import { createRunContext, sliceLines, sliceTextChunks } from './sliceRunner';
import type {
  PolishOptions,
  PolishRunHooks,
  PolishStage,
  PolishTextResult,
} from './types/polish.types';

/** 各阶段在全局进度中的占比区间：只影响进度反馈，不影响精校结果 */
const STAGE_CLEAN: PolishStage = { from: 0, to: 0.12 };
const STAGE_WIDTH: PolishStage = { from: 0.12, to: 0.26 };
const STAGE_HEADING: PolishStage = { from: 0.26, to: 0.42 };
const STAGE_JOIN: PolishStage = { from: 0.42, to: 0.52 };
const STAGE_PARAGRAPH: PolishStage = { from: 0.52, to: 0.72 };
const STAGE_CHAPTER: PolishStage = { from: 0.72, to: 0.88 };
const STAGE_COUNT: PolishStage = { from: 0.88, to: 0.97 };

/** 对原始解码文本执行精校（分片异步，片间让出主线程） */
export async function polishText(
  rawText: string,
  fallbackTitle: string,
  options: PolishOptions = {},
  hooks: PolishRunHooks = {},
): Promise<PolishTextResult> {
  const ctx = createRunContext(hooks);

  // 1. 基础清理并切行：按字符分片，跨块的行与换行都能正确拼接
  const normalize = createNormalizeTextProcessor();
  await sliceTextChunks(rawText, STAGE_CLEAN, ctx, chunk =>
    normalize.pushChunk(chunk),
  );
  // 行数组是后续所有规则的数据形态，旧引用被覆盖后即可回收
  let lines = normalize.finish();

  // 2. 安全全半角统一
  const width = createNormalizeWidthProcessor(options);
  await sliceLines(lines, STAGE_WIDTH, ctx, line => width.push(line));
  const widthResult = width.finish();
  lines = widthResult.lines;

  // 3. 章节标题修复
  const headings = createRepairHeadingsProcessor();
  await sliceLines(lines, STAGE_HEADING, ctx, line => headings.push(line));
  const headingResult = headings.finish();
  lines = headingResult.lines;

  // 4. 句中换行合并（默认开启，可用 options.mergeSentenceLines=false 关闭）
  let joinedLines = 0;
  if (options.mergeSentenceLines !== false) {
    const join = createJoinSentenceLinesProcessor();
    await sliceLines(lines, STAGE_JOIN, ctx, line => join.push(line));
    const joinResult = join.finish();
    lines = joinResult.lines;
    joinedLines = joinResult.joinedLines;
  }

  // 5. 段落修复
  const paragraphs = createRepairParagraphsProcessor();
  await sliceLines(lines, STAGE_PARAGRAPH, ctx, line => paragraphs.push(line));
  const paragraphResult = paragraphs.finish();
  lines = paragraphResult.lines;

  // 6. 无标题自动分章
  const chapters = createGenerateChaptersProcessor();
  await sliceLines(lines, STAGE_CHAPTER, ctx, line => chapters.push(line));
  const chapterResult = chapters.finish();
  lines = chapterResult.lines;

  // 7. 章节数与总字数统计：复用解析侧增量扫描器，
  //    避免「再拼一份全文 + 再扫一遍」，统计口径与阅读侧解析器一致
  const scanner = createChapterScanner(fallbackTitle);
  let chapterCount = 0;
  let totalChars = 0;
  const finalLines = lines;
  await sliceLines(finalLines, STAGE_COUNT, ctx, (line, index) => {
    totalChars += line.length;
    // 除最后一行外补回换行，让扫描器按「一行一段」的原始口径判定标题
    const chunk = index === finalLines.length - 1 ? line : `${line}\n`;
    chapterCount += scanner.push(chunk).length;
  });
  chapterCount += scanner.finish().length;

  ctx.reportProgress(1);

  return {
    text: finalLines.join('\n'),
    stats: {
      totalChars,
      chapterCount,
      insertedChapters: chapterResult.insertedChapters,
      repairedHeadings: headingResult.repairedHeadings,
      joinedLines,
      splitParagraphs: paragraphResult.splitParagraphs,
      normalizedWidths: widthResult.changes,
    },
  };
}
