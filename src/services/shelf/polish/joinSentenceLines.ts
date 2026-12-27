/**
 * 精校 · 句中换行合并
 *
 * 针对「一句话被硬换行截断」的场景（如：他轻轻\n的拿开被子。）：
 * - 仅当上一行最后一个字符是汉字、且下一行第一个字符是汉字时，去掉两者之间的换行；
 * - 两侧任一为空行或章节标题行时不参与合并，避免把标题与正文、段落与段落粘连；
 * - 标点（。！？，、；：“”等）、英数、以引号开头的行天然不满足条件，保持原样。
 *
 * 规则确定性且幂等：合并后不会再次产生可合并的换行。
 */

import { isHeadingLine } from './headingRules';
import type { LineJoinResult } from './types/polish.types';

/** 汉字（含扩展 A 区）：与 normalizeWidth 的中文语境判定同口径 */
const CJK_CHAR = /[\u3400-\u4DBF\u4E00-\u9FFF]/;

/** 去掉一句话内汉字之间的换行符，返回新文本与去掉的换行数量 */
export function joinSentenceLines(input: string): LineJoinResult {
  if (input.length === 0) {
    return { text: '', joinedLines: 0 };
  }

  const output: string[] = [];
  let joinedLines = 0;
  // 上一行是否为标题行：标题行之后的换行一律不合并
  let prevIsHeading = false;

  for (const line of input.split('\n')) {
    const heading = isHeadingLine(line);
    const prev = output.length > 0 ? output[output.length - 1] : '';

    // 可合并条件：两侧都非空、都不是标题行、上行末字与下行首字都是汉字
    if (
      !heading &&
      !prevIsHeading &&
      prev.length > 0 &&
      line.length > 0 &&
      CJK_CHAR.test(prev[prev.length - 1]) &&
      CJK_CHAR.test(line[0])
    ) {
      // 直接把下一行接到上一行末尾，相当于去掉这一处换行
      output[output.length - 1] = prev + line;
      joinedLines += 1;
      // 合并后的行一定不是标题行
      prevIsHeading = false;
      continue;
    }

    output.push(line);
    prevIsHeading = heading;
  }

  return { text: output.join('\n'), joinedLines };
}
