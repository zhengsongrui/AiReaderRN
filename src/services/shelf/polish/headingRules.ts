/**
 * 精校 · 章节标题判定（模块内共用）
 *
 * 与解析器同口径：行去首尾空白后非空、长度不超过上限、匹配标题前缀规则。
 */

import { HEADING_PREFIX, MAX_HEADING_LENGTH } from './polish.constants';

/** 是否是可被解析器识别的章节标题行 */
export function isHeadingLine(line: string): boolean {
  const title = line.trim();
  return (
    title.length > 0 &&
    title.length <= MAX_HEADING_LENGTH &&
    HEADING_PREFIX.test(title)
  );
}
