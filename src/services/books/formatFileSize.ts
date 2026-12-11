/**
 * 文件大小展示格式化
 *
 * 只把字节数转成书架行显示的文本。
 */

/** 字节数转展示文本 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
