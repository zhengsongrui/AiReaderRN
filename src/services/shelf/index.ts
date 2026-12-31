/**
 * 书架服务统一出口
 *
 * 实际实现已按场景归入本目录：
 * - 目录与路径：booksDir.ts
 * - 大小格式化：formatFileSize.ts
 * - 文件选择：txtPicker.ts
 * - 书架扫描：shelfScanner.ts
 * - 导入复制：bookImporter.ts
 * - 删除文件：bookRemover.ts
 * - 本机精校：bookPolisher.ts（纯函数规则与分片调度在 polish/）
 *
 * 此处只做转导出，供页面按“书架能力”统一引用。
 */

export { importBookFromPicker } from './bookImporter';
export { deleteBook } from './bookRemover';
export { polishBookCopy } from './bookPolisher';
export { PolishCancelledError } from './polish/sliceRunner';
export { listShelfBooks } from './shelfScanner';
