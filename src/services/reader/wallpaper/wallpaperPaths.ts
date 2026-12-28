/**
 * 壁纸私有目录与文件名工具
 *
 * - 只负责目录位置、目录创建、路径 / URI 拼装与文件删除，不读写数据库。
 * - 数据库只存文件名，绝对路径在运行时推导：iOS 应用沙盒路径在升级后会变化，
 *   存绝对路径会让旧记录全部失效。
 */

import { fs } from 'react-native-blob-util';

/** 壁纸目录：应用私有文档目录下的 wallpapers 子目录 */
export const WALLPAPERS_DIR = `${fs.dirs.DocumentDir}/wallpapers`;

/** 确保壁纸目录存在 */
export async function ensureWallpapersDir(): Promise<void> {
  if (!(await fs.exists(WALLPAPERS_DIR))) {
    await fs.mkdir(WALLPAPERS_DIR);
  }
}

/** 由文件名拼出绝对路径（不含协议前缀，供文件读写使用） */
export function getWallpaperPath(fileName: string): string {
  return `${WALLPAPERS_DIR}/${fileName}`;
}

/** 由文件名拼出图片 URI（带 file:// 前缀，供 Image 组件使用） */
export function getWallpaperUri(fileName: string): string {
  return `file://${getWallpaperPath(fileName)}`;
}

/** 文件名自增序号：同一毫秒内连续导入多张时保证文件名不重复 */
let fileNameSequence = 0;

/** 生成不冲突的壁纸文件名：时间戳 + 递增序号 + 规范化扩展名 */
export function buildWallpaperFileName(extension: string): string {
  fileNameSequence += 1;
  const normalized = extension.replace(/^\./, '').toLowerCase() || 'jpg';
  return `${Date.now()}_${fileNameSequence}.${normalized}`;
}

/** 删除壁纸文件：文件不存在时静默通过，删除失败由调用方决定是否忽略 */
export async function deleteWallpaperFile(fileName: string): Promise<void> {
  const path = getWallpaperPath(fileName);
  if (await fs.exists(path)) {
    await fs.unlink(path);
  }
}
