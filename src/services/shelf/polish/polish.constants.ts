/**
 * 本机精校常量
 *
 * - 精校是独立分支模块：只读源书、只输出新书，不参与阅读与解析链路。
 * - 阈值与标题规则集中在此，便于调整、复用与单测引用。
 */

/** 新书文件名后缀：{原名}_本机精校版.txt */
export const POLISH_SUFFIX = '_本机精校版';

/** 标题最大长度：与解析器保持一致，超过该长度的标题行会被解析器忽略 */
export const MAX_HEADING_LENGTH = 40;

/** 单段最大长度：超过视为缺少换行的超长行，需要分句后重新分段 */
export const MAX_PARAGRAPH_LENGTH = 200;

/** 旁白归并目标长度：超长行切句后，旁白句子按该长度归并成段 */
export const PARAGRAPH_TARGET_LENGTH = 120;

/** 无标题自动分章阈值：按段落累计达到该字数后在段末切章 */
export const CHAPTER_CHUNK_CHARS = 3000;

/**
 * 章节标题模式主体。
 *
 * 与 src/services/common/parse/chapterIndexBuilder.ts 的 CHAPTER_TITLE 保持同一套规则，
 * 保证精校产出与修复后的标题都能被现有解析器识别。
 */
export const HEADING_PATTERN_SOURCE =
  '第[0-9一二三四五六七八九十百千万零〇两]+[章节回卷部篇集]|序章|楔子|前言|引子|后记|尾声|番外|大结局|Chapter\\s+\\d+';

/** 行首标题匹配：锚定行首，忽略大小写 */
export const HEADING_PREFIX = new RegExp(`^(?:${HEADING_PATTERN_SOURCE})`, 'i');
