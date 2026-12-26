/**
 * 精校 · 段落修复
 *
 * - 只处理缺少换行的超长行（超过 MAX_PARAGRAPH_LENGTH），正常短段保持原样；
 * - 超长行复用阅读侧同一套分句规则 splitSentences，保证阅读排版口径一致；
 * - 对话句（开引号开头）单独成段；旁白句按 PARAGRAPH_TARGET_LENGTH 归并成段；
 * - 所有输出段落都不超过 MAX_PARAGRAPH_LENGTH，保证二次精校幂等。
 */

import { splitSentences } from '../../reader/chapterLayout';
import { isHeadingLine } from './headingRules';
import {
  MAX_PARAGRAPH_LENGTH,
  PARAGRAPH_TARGET_LENGTH,
} from './polish.constants';
import type { ParagraphRepairResult } from './types/polish.types';

/** 对话句开引号：与 splitSentences 支持的引号类型一致 */
const DIALOGUE_OPENERS = new Set(['“', '‘', '「', '『']);

/** 无标点超长串的硬切位置：优先在这些字符之后断开 */
const SOFT_BREAK = /[\s，、；：,;:]/;

/** 是否对话句：以成对引号的开引号开头 */
function isDialogueSentence(sentence: string): boolean {
  return sentence.length > 0 && DIALOGUE_OPENERS.has(sentence[0]);
}

/**
 * 把没有任何断句标点的超长内容按最大长度硬切。
 *
 * 切点优先落在窗口后半段最近的空白或逗号处，尽量保持可读；
 * 切点避开代理对中间，避免把 emoji 等字符切成两半。
 */
function hardWrap(line: string): string[] {
  const chunks: string[] = [];
  let start = 0;

  while (start < line.length) {
    if (line.length - start <= MAX_PARAGRAPH_LENGTH) {
      chunks.push(line.slice(start));
      break;
    }

    let end = start + MAX_PARAGRAPH_LENGTH;

    // 在窗口后半段寻找软切点
    for (let index = end - 1; index > start + MAX_PARAGRAPH_LENGTH / 2; index -= 1) {
      if (SOFT_BREAK.test(line[index])) {
        end = index + 1;
        break;
      }
    }

    // 高位代理不能作为切点末尾，把该字符留到下一块
    const lastCode = line.charCodeAt(end - 1);
    if (lastCode >= 0xd800 && lastCode <= 0xdbff && end < line.length) {
      end -= 1;
    }
    if (end <= start) {
      end = start + 1;
    }

    chunks.push(line.slice(start, end));
    start = end;
  }

  return chunks;
}

/** 修复超长行分段：返回新文本与拆分出的额外段落数量 */
export function repairParagraphs(input: string): ParagraphRepairResult {
  if (input.length === 0) {
    return { text: '', splitParagraphs: 0 };
  }

  const output: string[] = [];
  let splitParagraphs = 0;

  for (const rawLine of input.split('\n')) {
    const line = rawLine.trim();

    if (line.length === 0) {
      output.push('');
      continue;
    }

    // 标题行与正常短段保持原样
    if (isHeadingLine(line) || line.length <= MAX_PARAGRAPH_LENGTH) {
      output.push(line);
      continue;
    }

    const sentences = splitSentences(line);

    if (sentences.length <= 1) {
      // 整行只有一句或没有可用标点：硬切兜底，保证每段不超过上限
      const chunks = hardWrap(line);
      output.push(...chunks);
      splitParagraphs += chunks.length - 1;
      continue;
    }

    const repaired: string[] = [];
    let current = '';

    // 单段超过上限时继续硬切，保证输出行长度稳定、二次精校不再变化
    const pushParagraph = (paragraph: string): void => {
      if (paragraph.length <= MAX_PARAGRAPH_LENGTH) {
        repaired.push(paragraph);
        return;
      }
      repaired.push(...hardWrap(paragraph));
    };

    for (const sentence of sentences) {
      if (isDialogueSentence(sentence)) {
        if (current.length > 0) {
          pushParagraph(current);
          current = '';
        }
        pushParagraph(sentence);
        continue;
      }

      if (
        current.length > 0 &&
        current.length + sentence.length > PARAGRAPH_TARGET_LENGTH
      ) {
        pushParagraph(current);
        current = '';
      }
      current += sentence;
    }

    if (current.length > 0) {
      pushParagraph(current);
    }

    output.push(...repaired);
    splitParagraphs += Math.max(0, repaired.length - 1);
  }

  return { text: output.join('\n'), splitParagraphs };
}
