/**
 * 章节正文排版拆分
 *
 * - 纯文本处理，不依赖 React Native，便于单测与后续朗读分句复用。
 * - 分段只认换行符：一行即一段，标点不参与分段。
 * - 分句认句末标点（含分号）；终止符后紧跟的引号/括号归属前一句。
 * - 成对引号（“” ‘ ’ 「」 『』）内部视为完整人物话语，任何标点都不分句，支持嵌套。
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

/** 终止符后的收尾符号：跟随前一句，不单独成句；也用于跳过引号内容末尾的收尾符号 */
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

/** 成对引号：开符号 -> 同类型闭符号；四类引号规则一致，包住的内容不再分句 */
const QUOTE_PAIRS: Record<string, string> = {
  '“': '”',
  '‘': '’',
  '「': '」',
  '『': '』',
};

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
 * 判断引号内的内容是否以句末终止符收尾。
 *
 * - closeIndex 为闭合引号的下标，从它前一个字符开始向前看；
 * - 收尾符号（含嵌套引号的闭合符号）归属引号内容，先跳过；
 * - 找到的首个非收尾符号属于终止符时，允许在此闭合引号后断句。
 */
function endsWithSentenceEnd(paragraph: string, closeIndex: number): boolean {
  let index = closeIndex - 1;
  while (index >= 0 && TRAILING_CLOSERS.has(paragraph[index])) {
    index -= 1;
  }
  return index >= 0 && SENTENCE_ENDS.has(paragraph[index]);
}

/**
 * 段内分句。
 *
 * 规则：
 * - 成对引号（“” ‘ ’ 「」 『』）包住的内容视为完整人物话语，内部任何标点都不分句；
 *   引号按同类型配对，支持嵌套，未配对引号不做额外校验（错误文本留给精校处理）；
 * - 引号闭合到最外层时，若引号内容以句末终止符收尾，则在闭合引号后断句；
 * - 引号外遇到终止符串（如 ……、？！）时一次吞掉连写终止符；
 * - 引号外终止符后紧跟收尾引号/括号时，收尾符号归属本句，并在其后断句；
 * - 单独的收尾引号不是断句点，段末无标点的剩余文本作为最后一句保留。
 *
 * 示例：
 * - “来了。”他说。 -> [“来了。”, 他说。]
 * - “真的吗？”他问。 -> [“真的吗？”, 他问。]
 * - “等等……”他说。 -> [“等等……” , 他说。]
 * - “放肆！还不跪下！” -> [“放肆！还不跪下！”]
 * - 他说“好”然后走了。 -> [他说“好”然后走了。]
 * - 他说：“你好。我来了。” -> [他说：“你好。我来了。”]
 * - 等等……然后 -> [等等……, 然后]
 */
export function splitSentences(paragraph: string): string[] {
  const sentences: string[] = [];
  // 当前句的起始下标
  let start = 0;
  // 扫描游标
  let cursor = 0;
  // 引号栈：保存每层期待匹配的闭引号字符
  const quoteStack: string[] = [];

  while (cursor < paragraph.length) {
    const char = paragraph[cursor];

    // 开引号：入栈，随后内容进入引号保护
    const expectedClose = QUOTE_PAIRS[char];
    if (expectedClose) {
      quoteStack.push(expectedClose);
      cursor += 1;
      continue;
    }

    // 闭引号：仅匹配当前最内层引号时闭合
    if (quoteStack.length > 0 && char === quoteStack[quoteStack.length - 1]) {
      quoteStack.pop();
      cursor += 1;

      // 回到最外层引号外，且引号内容以终止符收尾时，在闭合引号后断句
      if (
        quoteStack.length === 0 &&
        endsWithSentenceEnd(paragraph, cursor - 1)
      ) {
        while (
          cursor < paragraph.length &&
          TRAILING_CLOSERS.has(paragraph[cursor])
        ) {
          cursor += 1;
        }
        sentences.push(paragraph.slice(start, cursor));
        start = cursor;
      }
      continue;
    }

    // 引号内：任何标点都不切句
    if (quoteStack.length > 0) {
      cursor += 1;
      continue;
    }

    if (!SENTENCE_ENDS.has(char)) {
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
