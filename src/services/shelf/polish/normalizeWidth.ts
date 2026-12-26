/**
 * 精校 · 安全全半角统一
 *
 * 只处理确定性、低风险的部分，确保不改变原文语义：
 * - 全角字母（Ａ-Ｚａ-ｚ）与全角数字（０-９）转半角；
 * - 中文语境下的半角标点 , . ! ? : ; 转全角；
 * - 中文语境下的 ... 或 。。。 统一为 ……；
 * - 不转换引号，不动英数上下文（小数 1.5、时间 3:2、URL、英文标点等）。
 */

import type {
  PolishOptions,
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

/** ASCII 单词字符：用于排除英数上下文（小数点、时间、URL、英文逗号等） */
function isAsciiWord(char: string | undefined): boolean {
  return char !== undefined && /[A-Za-z0-9_]/.test(char);
}

/** 是否属于中文语境（汉字或中文标点） */
function isChineseContext(char: string | undefined): boolean {
  return char !== undefined && (CJK_CHAR.test(char) || CN_PUNCT.test(char));
}

/**
 * 把中文语境下的省略写法统一为中文省略号。
 *
 * 仅当前后至少一侧是中文语境时转换，避免改动英文里的 ...
 */
function normalizeEllipsis(text: string): { text: string; changes: number } {
  let changes = 0;
  const next = text.replace(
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

/** 统一全半角格式，返回新文本与替换次数 */
export function normalizeWidth(
  input: string,
  options: PolishOptions = {},
): WidthNormalizeResult {
  let text = input;
  let changes = 0;

  // 1. 全角字母与数字 → 半角
  text = text.replace(FULL_WIDTH_ALNUM, char => {
    changes += 1;
    return String.fromCharCode(char.charCodeAt(0) - 0xfee0);
  });

  // 2. 省略号统一（默认开启）
  if (options.normalizeEllipsis !== false) {
    const ellipsis = normalizeEllipsis(text);
    text = ellipsis.text;
    changes += ellipsis.changes;
  }

  // 3. 中文语境下的半角标点 → 全角
  text = text.replace(
    /[,.!?:;]/g,
    (match, offset: number, full: string) => {
      // 找到当前标点所在连续半角标点串的起点，用串前字符判断语境
      let runStart = offset;
      while (runStart > 0 && HALF_PUNCT.has(full[runStart - 1])) {
        runStart -= 1;
      }
      const prevContext = full[runStart - 1];
      const nextContext = full[offset + match.length];

      // 英数上下文（1.5、3:2、URL、英文标点）保持原样
      if (isAsciiWord(prevContext) || isAsciiWord(nextContext)) {
        return match;
      }
      // 小数点或省略号残留不转换
      if (prevContext === '.' || nextContext === '.') {
        return match;
      }
      // 只有前文是中文语境才转换，避免把英文行里的标点误转
      if (!isChineseContext(prevContext)) {
        return match;
      }
      changes += 1;
      return HALF_TO_FULL[match];
    },
  );

  return { text, changes };
}
