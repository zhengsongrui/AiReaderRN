/**
 * 本机精校 · 安全全半角统一
 *
 * 只处理确定性、低风险的部分，确保不改变原文语义：
 * - 全角字母（Ａ-Ｚａ-ｚ）与全角数字（０-９）转半角；
 * - 中文语境下的半角标点 , . ! ? : ; 转全角；
 * - 中文语境下的 ... 或 。。。 统一为 ……；
 * - 不转换引号，不动英数上下文（小数 1.5、时间 3:2、URL、英文标点等）。
 *
 * 实现为「行处理器」：换行符既不是中文字符也不是半角标点，
 * 三条规则都不跨行，因此按行处理与整篇处理结果完全一致，便于大文件分片调度。
 */

import type {
  LineProcessor,
  PolishOptions,
  WidthNormalizeLinesResult,
  WidthNormalizeResult,
} from './types/polish.types';

/** 中文汉字（含扩展 A 区） */
const CJK_CHAR = /[\u3400-\u4DBF\u4E00-\u9FFF]/;

/** 中文标点：用于中文语境判定，包含本次转换会产出的全角标点 */
const CN_PUNCT = /[，。！？：；、“”‘’（）《》〈〉【】「」『』…—]/;

/** 半角标点集合：按中文语境决定是否转全角 */
const HALF_PUNCT = new Set([',', '.', '!', '?', ':', ';']);

/** 半角标点到全角标点的映射 */
const HALF_TO_FULL: Record<string, string> = {
  ',': '，',
  '.': '。',
  '!': '！',
  '?': '？',
  ':': '：',
  ';': '；',
};

/** 全角字母与全角数字：只转换这一类，避免误伤中文全角标点 */
const FULL_WIDTH_ALNUM = /[\uFF10-\uFF19\uFF21-\uFF3A\uFF41-\uFF5A]/g;

/**
 * 行快速预判：含全角字母数字、半角标点或中文句号时才需要逐行处理。
 * 半角点号覆盖了 ... 写法，中文句号覆盖了 。。。 写法。
 */
const HAS_TARGET = /[\uFF10-\uFF19\uFF21-\uFF3A\uFF41-\uFF5A,.!?:;。]/;

/** ASCII 单词字符：用于排除英数上下文（小数点、时间、URL、英文逗号等） */
function isAsciiWord(char: string | undefined): boolean {
  return char !== undefined && /[A-Za-z0-9_]/.test(char);
}

/** 是否属于中文语境（汉字或中文标点） */
function isChineseContext(char: string | undefined): boolean {
  return char !== undefined && (CJK_CHAR.test(char) || CN_PUNCT.test(char));
}

/**
 * 把中文语境下的省略写法统一为中文省略号（单行内）。
 *
 * 仅当前后至少一侧是中文语境时转换，避免改动英文里的 ...；
 * 行首 / 行尾视为非中文语境，与整篇处理时换行符的判定结果一致。
 */
function normalizeEllipsisInLine(line: string): {
  text: string;
  changes: number;
} {
  let changes = 0;
  const next = line.replace(
    /\.{3,}|。{2,}/g,
    (match, offset: number, full: string) => {
      const prev = full[offset - 1];
      const nextChar = full[offset + match.length];
      if (!isChineseContext(prev) && !isChineseContext(nextChar)) {
        return match;
      }
      changes += 1;
      return '……';
    },
  );
  return { text: next, changes };
}

/**
 * 中文语境下的半角标点转全角（单遍扫描）。
 *
 * 连续半角标点串共享同一个「串前字符」作为语境：扫描时记住串起点，
 * 避免每遇到一个标点就向前回溯整串（原实现在长标点串上是 O(k²)）。
 */
function normalizeHalfPunctInLine(line: string): {
  text: string;
  changes: number;
} {
  /** 输出片段：只把需要替换的位置切开，其余部分整段拷贝 */
  const parts: string[] = [];
  let changes = 0;
  // 上次拷贝到 parts 的位置
  let copiedUntil = 0;
  // 当前半角标点串的起点；-1 表示当前字符不在串内
  let runStart = -1;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];

    if (!HALF_PUNCT.has(char)) {
      runStart = -1;
      continue;
    }

    // 串内沿用同一个串起点，串首字符才记录起点
    if (runStart < 0) {
      runStart = index;
    }

    // 串前字符作为中文语境判定，当前字符的下一个字符用于排除英数上下文
    const prevContext = runStart > 0 ? line[runStart - 1] : undefined;
    const nextContext = line[index + 1];

    // 英数上下文（1.5、3:2、URL、英文标点）保持原样
    if (isAsciiWord(prevContext) || isAsciiWord(nextContext)) {
      continue;
    }
    // 小数点或省略号残留不转换
    if (prevContext === '.' || nextContext === '.') {
      continue;
    }
    // 只有前文是中文语境才转换，避免把英文行里的标点误转
    if (!isChineseContext(prevContext)) {
      continue;
    }

    parts.push(line.slice(copiedUntil, index));
    parts.push(HALF_TO_FULL[char]);
    copiedUntil = index + 1;
    changes += 1;
  }

  if (changes === 0) {
    return { text: line, changes: 0 };
  }

  parts.push(line.slice(copiedUntil));
  return { text: parts.join(''), changes };
}

/** 宽度归一处理器：逐行喂入，finish 返回行数组与替换次数 */
export function createNormalizeWidthProcessor(
  options: PolishOptions = {},
): LineProcessor<WidthNormalizeLinesResult> {
  const lines: string[] = [];
  let changes = 0;

  return {
    push(line: string): void {
      // 完全不含目标字符：原样输出，省掉三次行内遍历
      if (!HAS_TARGET.test(line)) {
        lines.push(line);
        return;
      }

      let text = line;

      // 1. 全角字母与数字 → 半角
      text = text.replace(FULL_WIDTH_ALNUM, char => {
        changes += 1;
        return String.fromCharCode(char.charCodeAt(0) - 0xfee0);
      });

      // 2. 省略号统一（默认开启）
      if (options.normalizeEllipsis !== false) {
        const ellipsis = normalizeEllipsisInLine(text);
        text = ellipsis.text;
        changes += ellipsis.changes;
      }

      // 3. 中文语境下的半角标点 → 全角
      const punct = normalizeHalfPunctInLine(text);
      text = punct.text;
      changes += punct.changes;

      lines.push(text);
    },
    finish(): WidthNormalizeLinesResult {
      return { lines, changes };
    },
  };
}

/** 统一全半角格式，返回新文本与替换次数 */
export function normalizeWidth(
  input: string,
  options: PolishOptions = {},
): WidthNormalizeResult {
  const processor = createNormalizeWidthProcessor(options);
  for (const line of input.split('\n')) {
    processor.push(line);
  }
  const { lines, changes } = processor.finish();
  return { text: lines.join('\n'), changes };
}
