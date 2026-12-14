/**
 * 书籍键（纯函数）
 *
 * 书架扫描、导入与解析链路都要由文件路径推导书籍键，
 * 属于多场景共用的纯逻辑，故归入 common。
 */

/**
 * 由文件路径取书籍键：文件名去掉 .txt。
 * books 目录内文件名唯一，可作为数据库主键，不受私有目录路径变化影响。
 */
export function getBookKey(filePath: string): string {
  const fileName = filePath.slice(filePath.lastIndexOf('/') + 1);
  return fileName.replace(/\.txt$/i, '');
}
