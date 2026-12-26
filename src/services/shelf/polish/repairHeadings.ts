/**
 * 精校 · 章节标题修复
 *
 * 只调整换行，不改写标题文字：
 * - 标题行超过 40 字（解析器会忽略）时，把标题前缀拆为独立标题行，其余作为正文段；
 * - 标题粘连在前文之后（行内标题）时，在其前插入换行并让标题独立成行；
 * - 已有合规标题行保持原样，保证幂等。
 */

import { isHeadingLine } from './headingRules';
import {
  HEADING_PATTERN_SOURCE,
  HEADING_PREFIX,
  MAX_HEADING_LENGTH,
} from './polish.constants';
import type { HeadingRepairResult } from './types/polish.types';

/**
 * 行内标题前面允许出现的字符：只有完整句子结束后才可能是标题起点，
 * 排除「他说：第二章是重点」这类叙述文字被误判。
 */
const BEFORE_INLINE = new Set([
  '。',
  '！',
  '？',
  '…',
  '”',
  '’',
  '」',
  '』',
  '"',
  "'",
  ')',
  '）',
  '】',
]);

/** 标题与正文拆出的两部分；hasTitle 表示前缀后确实带上了独立标题词 */
type HeadingSplit = {
  heading: string;
  body: string;
  hasTitle: boolean;
};

/**
 * 从以标题前缀开头的片段里拆出标题与正文。
 *
 * - 前缀后只有空白分隔出独立词语时，才把该词并入标题（如「第二章 新的开始」）；
 * - 没有空白分隔或标题过长时，标题只保留前缀（如「第二章」），剩余全部作为正文，
 *   避免把正文误挪进标题造成文字位置变化。
 */
function splitHeadingFromPiece(piece: string, prefixEnd: number): HeadingSplit {
  const base = piece.slice(0, prefixEnd);
  const after = piece.slice(prefixEnd);
  const trimmed = after.trimStart();

  if (trimmed.length === 0) {
    return { heading: base, body: '', hasTitle: false };
  }

  const spaceIndex = trimmed.indexOf(' ');
  if (spaceIndex > 0) {
    const titleToken = trimmed.slice(0, spaceIndex);
    const separator = after.startsWith(' ') ? ' ' : '';
    const heading = `${base}${separator}${titleToken}`;
    if (heading.length <= MAX_HEADING_LENGTH) {
      const body = trimmed.slice(spaceIndex).trim();
      if (body.length > 0) {
        return { heading, body, hasTitle: true };
      }
    }
  }

  // 无空白分隔或候选标题过长：标题只保留前缀，其余作为正文
  return { heading: base, body: trimmed, hasTitle: false };
}

/** 行内标题拆分结果 */
type InlineHeading = {
  /** 行内标题的起始下标 */
  start: number;
  /** 独立成行的标题 */
  heading: string;
  /** 标题之后的正文（可能为空） */
  body: string;
};

/** 在行内查找可拆分的标题；找不到返回 null */
function findInlineHeading(line: string): InlineHeading | null {
  // 每次新建带全局标志的正则，避免 lastIndex 状态串扰
  const pattern = new RegExp(HEADING_PATTERN_SOURCE, 'gi');

  for (;;) {
    const match = pattern.exec(line);
    if (!match) {
      return null;
    }
    const start = match.index;
    // 行首标题由主流程处理
    if (start === 0) {
      continue;
    }
    // 标题前必须是完整句子结尾
    if (!BEFORE_INLINE.has(line[start - 1])) {
      continue;
    }
    const prefixEnd = start + match[0].length;
    const next = line[prefixEnd];
    // 标题前缀后必须是空白或行尾，排除「第二章的内容」这类叙述
    if (next !== undefined && !/\s/.test(next)) {
      continue;
    }

    const tail = line.slice(start);
    const split = splitHeadingFromPiece(tail, match[0].length);

    // 能找到「标题 + 空白 + 正文」结构：按结构拆出标题与正文
    if (split.hasTitle) {
      return { start, heading: split.heading, body: split.body };
    }

    // 标题后没有正文：整个尾部作为标题，需长度合规且不以句子标点收尾，
    // 排除「第一章 的内容很有意思。」这类叙述被误判为标题
    if (tail.length <= MAX_HEADING_LENGTH) {
      const last = tail[tail.length - 1];
      if (!/[。！？，、；]/.test(last)) {
        return { start, heading: tail.trim(), body: '' };
      }
    }
    continue;
  }
}

/** 修复标题换行：返回新文本与修复数量 */
export function repairHeadings(input: string): HeadingRepairResult {
  if (input.length === 0) {
    return { text: '', repairedHeadings: 0 };
  }

  let repairedHeadings = 0;
  const output: string[] = [];
  // 待处理行队列：拆分出的正文可能还粘连下一个标题，需要继续处理
  const queue = input.split('\n');
  // 防御异常输入导致的死循环：每一步最多消费一个字符规模，留足余量
  let guard = input.length * 3 + 100;

  while (queue.length > 0) {
    if (guard <= 0) {
      output.push(...queue);
      break;
    }
    guard -= 1;

    const rawLine = queue.shift() as string;
    const line = rawLine.trim();

    if (line.length === 0) {
      output.push('');
      continue;
    }

    // 1. 合规标题行：长度与规则都满足解析器要求，原样保留
    if (isHeadingLine(line)) {
      output.push(line);
      continue;
    }

    // 2. 行首标题但整行过长（标题与正文粘连）：拆成标题行 + 正文
    if (line.length > MAX_HEADING_LENGTH && HEADING_PREFIX.test(line)) {
      const prefixMatch = HEADING_PREFIX.exec(line) as RegExpExecArray;
      const split = splitHeadingFromPiece(line, prefixMatch[0].length);
      repairedHeadings += 1;
      output.push(split.heading);
      if (split.body.length > 0) {
        queue.unshift(split.body);
      }
      continue;
    }

    // 3. 行内标题：在完整句末之后出现、且标题后有空白分隔时拆分
    const inline = findInlineHeading(line);
    if (inline) {
      const before = line.slice(0, inline.start).trim();
      if (before.length > 0) {
        output.push(before);
      }
      output.push(inline.heading);
      if (inline.body.length > 0) {
        queue.unshift(inline.body);
      }
      repairedHeadings += 1;
      continue;
    }

    // 4. 普通正文行：原样保留
    output.push(line);
  }

  return { text: output.join('\n'), repairedHeadings };
}
