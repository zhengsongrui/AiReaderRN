/**
 * 书签摘要（纯函数）
 *
 * 书签列表只展示句子的短摘要，不保存全文。
 */

/** 摘要最大字符数 */
export const BOOKMARK_EXCERPT_LIMIT = 60;

/**
 * 生成书签列表用的短摘要。
 *
 * - 去掉首尾空白，避免把正文缩进带进列表；
 * - 超过上限时截断并追加省略号。
 */
export function createBookmarkExcerpt(sentence: string): string {
  const text = sentence.trim();
  if (text.length <= BOOKMARK_EXCERPT_LIMIT) {
    return text;
  }
  return `${text.slice(0, BOOKMARK_EXCERPT_LIMIT)}…`;
}
