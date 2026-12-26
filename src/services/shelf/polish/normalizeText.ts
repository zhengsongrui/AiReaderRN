/**
 * 精校 · 基础清理
 *
 * 只做确定性格式清理，不改动任何文字内容：
 * - 去掉 BOM 与零宽字符；
 * - CRLF / CR 统一为 LF；
 * - 制表符与全角空格按空白处理；
 * - 每行首尾去空白，连续空格折叠为一个；
 * - 连续空行合并为一个，并去掉首尾空行。
 */

/** 零宽字符：BOM、零宽空格、零宽非连接符、零宽连接符 */
const ZERO_WIDTH = /[\u200B-\u200D\uFEFF]/g;

/** 控制字符：保留换行 \n，剔除其余不可见控制位（制表符在前面单独转空格） */
// 需要按码位剔除不可见控制字符，正则字面量由 no-control-regex 规则放行
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/** 清理全文格式，返回规范化后的文本（一段一行、LF 换行） */
export function normalizeText(input: string): string {
  if (input.length === 0) {
    return '';
  }

  const lines = input
    // 1. 零宽字符与 BOM
    .replace(ZERO_WIDTH, '')
    // 2. 统一换行符：先处理 \r，避免被当作控制字符删除
    .replace(/\r\n?/g, '\n')
    // 3. 制表符按空格处理
    .replace(/\t/g, ' ')
    // 4. 其余不可见控制字符
    .replace(CONTROL_CHARS, '')
    .split('\n')
    // 5. 行内空白整理：全角空格转普通空格、连续空格折叠、首尾去空白
    .map(line => line.replace(/\u3000/g, ' ').replace(/ {2,}/g, ' ').trim());

  // 6. 连续空行合并：最多保留一个空行
  const merged: string[] = [];
  for (const line of lines) {
    if (line.length === 0) {
      if (merged.length > 0 && merged[merged.length - 1] !== '') {
        merged.push('');
      }
      continue;
    }
    merged.push(line);
  }

  // 去掉末尾空行（首部空行在上面循环里已被跳过）
  while (merged.length > 0 && merged[merged.length - 1] === '') {
    merged.pop();
  }

  return merged.join('\n');
}
