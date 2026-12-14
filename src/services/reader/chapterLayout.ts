/**
 * 章节正文排版拆分
 *
 * - 纯文本处理，不依赖 React Native，便于单测与后续朗读分句复用。
 * - 分段只认换行符：一行即一段，标点不参与分段。
 * - 分句认句末标点（含分号）；终止符后紧跟的引号/括号归属前一句。
 */

import type { ParagraphLayout } from '../../types/reader.types';

/** 句末终止符：出现即视为一句结束 */
const SENTENCE_ENDS = new Set([
  '。',
  '！',
  '？',
  '!',
  '?',
  '…',
  '；',
  ';',
]);

/** 终止符后的收尾符号：跟随前一句，不单独成句 */
const TRAILING_CLOSERS = new Set([
  '”',
  '’',
  '"',
  "'",
  '」',
  '』',
  '）',
  ')',
  '】',
  '》',
  '〉',
  '］',
  ']',
]);

/**
 * 按换行符分段。
 *
 * - 统一 CRLF / CR 为 LF：正常读取链路已归一，这里再防御一次；
 * - 每行去掉首尾空白（含全角空格缩进）；
 * - 空行丢弃，段内标点原样保留。
 */
export function splitParagraphs(text: string): string[] {
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0);
}

/**
 * 段内分句。
 *
 * 规则：
 * - 遇到终止符串时一次吞掉连写终止符；
 * - 终止符（句号、问号、感叹号、省略号、分号）后紧跟收尾引号/括号时，
 *   引号归属本句，并在引号后断句；
 * - 单独的收尾引号不是断句点，段末无标点的剩余文本作为最后一句保留。
 *
 * 示例：
 * - “来了。”他说。 -> [“来了。”, 他说。]
 * - “真的吗？”他问。 -> [“真的吗？”, 他问。]
 * - “等等……”他说。 -> [“等等……” , 他说。]
 * - 他说“好”然后走了。 -> [他说“好”然后走了。]
 * - 等等……然后 -> [等等……, 然后]
 */
export function splitSentences(paragraph: string): string[] {
  const sentences: string[] = [];
  // 当前句的起始下标
  let start = 0;
  // 扫描游标
  let cursor = 0;

  while (cursor < paragraph.length) {
    if (!SENTENCE_ENDS.has(paragraph[cursor])) {
      cursor += 1;
      continue;
    }

    // 连写终止符（……、！？、!!）只算一次断句
    do {
      cursor += 1;
    } while (
      cursor < paragraph.length &&
      SENTENCE_ENDS.has(paragraph[cursor])
    );

    // 终止符后的收尾引号/括号归属本句
    while (
      cursor < paragraph.length &&
      TRAILING_CLOSERS.has(paragraph[cursor])
    ) {
      cursor += 1;
    }

    sentences.push(paragraph.slice(start, cursor));
    start = cursor;
  }

  // 段末没有终止符的剩余文本作为最后一句，保证不丢字
  if (start < paragraph.length) {
    sentences.push(paragraph.slice(start));
  }

  return sentences;
}

/** 把一章正文拆成“段落 -> 句子”的排版结构 */
export function layoutChapter(text: string): ParagraphLayout[] {
  return splitParagraphs(text).map(paragraph => ({
    sentences: splitSentences(paragraph),
  }));
}
