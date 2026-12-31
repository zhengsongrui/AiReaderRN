/**
 * 本机精校 · 句中换行合并
 *
 * 针对「一句话被硬换行截断」的场景（如：他轻轻\n的拿开被子。）：
 * - 仅当上一行最后一个字符是汉字、且下一行第一个字符是汉字时，去掉两者之间的换行；
 * - 两侧任一为空行或章节标题行时不参与合并，避免把标题与正文、段落与段落粘连；
 * - 标点（。！？，、；：“”等）、英数、以引号开头的行天然不满足条件，保持原样。
 *
 * 实现为「行处理器」：合并中的行用片段数组累积、定稿时才 join，
 * 原实现「长串 + 短串」反复拼接在超长句上会退化成 O(k²) 复制。
 * 规则确定性且幂等：合并后不会再次产生可合并的换行。
 */

import { isHeadingLine } from './headingRules';
import type {
  LineJoinLinesResult,
  LineJoinResult,
  LineProcessor,
} from './types/polish.types';

/** 汉字（含扩展 A 区）：与 normalizeWidth 的中文语境判定同口径 */
const CJK_CHAR = /[\u3400-\u4DBF\u4E00-\u9FFF]/;

/** 句中换行合并处理器：逐行喂入，finish 返回行数组与去掉的换行数量 */
export function createJoinSentenceLinesProcessor(): LineProcessor<LineJoinLinesResult> {
  /** 已定稿的输出行 */
  const output: string[] = [];
  /** 当前正在累积的一行片段；定稿时才 join，避免反复复制长串 */
  let currentParts: string[] = [];
  /** 当前行最后一个字符：空行时为 undefined，用于判断两侧是否汉字 */
  let currentLastChar: string | undefined;
  let joinedLines = 0;
  /** 上一行是否为标题行：标题行之后的换行一律不合并 */
  let prevIsHeading = false;

  /** 把当前累积行定稿到 output */
  const flush = (): void => {
    if (currentParts.length > 0) {
      output.push(currentParts.join(''));
      currentParts = [];
    }
    currentLastChar = undefined;
  };

  return {
    push(line: string): void {
      const heading = isHeadingLine(line);

      // 可合并条件：两侧都非空、都不是标题行、上行末字与下行首字都是汉字
      const canJoin =
        !heading &&
        !prevIsHeading &&
        currentLastChar !== undefined &&
        line.length > 0 &&
        CJK_CHAR.test(currentLastChar) &&
        CJK_CHAR.test(line[0]);

      if (canJoin) {
        // 接到当前行末尾，相当于去掉这一处换行
        currentParts.push(line);
        currentLastChar = line[line.length - 1];
        joinedLines += 1;
        // 合并后的行一定不是标题行
        prevIsHeading = false;
        return;
      }

      flush();
      currentParts.push(line);
      currentLastChar = line.length > 0 ? line[line.length - 1] : undefined;
      prevIsHeading = heading;
    },
    finish(): LineJoinLinesResult {
      flush();
      return { lines: output, joinedLines };
    },
  };
}

/** 去掉一句话内汉字之间的换行符，返回新文本与去掉的换行数量 */
export function joinSentenceLines(input: string): LineJoinResult {
  if (input.length === 0) {
    return { text: '', joinedLines: 0 };
  }

  const processor = createJoinSentenceLinesProcessor();
  for (const line of input.split('\n')) {
    processor.push(line);
  }
  const { lines, joinedLines } = processor.finish();

  return { text: lines.join('\n'), joinedLines };
}
