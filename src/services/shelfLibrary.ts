/**
 * 书架服务统一出口
 *
 * 实际实现已按功能拆分到 books/ 目录：
 * - 目录与路径：books/booksDir.ts
 * - 大小格式化：books/formatFileSize.ts
 * - 文件选择：books/txtPicker.ts
 * - 书架扫描：books/shelfScanner.ts
 * - 导入复制：books/bookImporter.ts
 * - 删除文件：books/bookRemover.ts
 *
 * 此处只做转导出，供页面按“书架能力”统一引用。
 */

export { importBookFromPicker } from './books/bookImporter';
export { deleteBook } from './books/bookRemover';
export { listShelfBooks } from './books/shelfScanner';
