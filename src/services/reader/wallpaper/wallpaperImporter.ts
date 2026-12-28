/**
 * 壁纸选择与导入
 *
 * - 选图：复用 @react-native-documents/picker 的图片类型 + 多选；用户取消返回 null。
 * - 导入：keepLocalCopy 把相册 content:// 转成本地副本 → 复制到私有壁纸目录 →
 *   读取原图宽高 → 写入壁纸表。复制或读尺寸失败时清理本次产物，不留孤儿文件。
 * - 不压缩图片：不引入额外原生依赖，缩略图内存由页面的 resizeMethod 控制。
 */

import { Image } from 'react-native';
import { fs } from 'react-native-blob-util';

import type { DocumentPickerResponse, FileToCopy } from '@react-native-documents/picker';
import {
  errorCodes,
  isErrorWithCode,
  keepLocalCopy,
  pick,
  types,
} from '@react-native-documents/picker';

import { insertWallpaper } from '../../../db/wallpaperRepo';
import type { WallpaperItem } from '../../../types/wallpaper.types';
import {
  buildWallpaperFileName,
  ensureWallpapersDir,
  getWallpaperPath,
} from './wallpaperPaths';

/** 打开系统图片选择器，支持多选；用户取消返回 null */
export async function pickWallpaperImages(): Promise<
  DocumentPickerResponse[] | null
> {
  try {
    return await pick({ type: [types.images], allowMultiSelection: true });
  } catch (error) {
    if (
      isErrorWithCode(error) &&
      error.code === errorCodes.OPERATION_CANCELED
    ) {
      return null;
    }
    throw new Error('选择壁纸失败，请稍后重试');
  }
}

/**
 * 解析壁纸扩展名：优先取文件名后缀，其次由 MIME 的 image/xxx 推导（jpeg 归一 jpg），
 * 都拿不到时回落 jpg。图片解码由内容嗅探，后缀只用于生成文件名。
 */
export function resolveWallpaperExtension(
  name: string | null,
  mime: string | null,
): string {
  const fromName = name?.match(/\.([a-zA-Z0-9]+)$/)?.[1]?.toLowerCase();
  if (fromName) {
    return fromName;
  }
  const fromMime = mime?.match(/^image\/([a-zA-Z0-9]+)$/)?.[1]?.toLowerCase();
  if (fromMime) {
    return fromMime === 'jpeg' ? 'jpg' : fromMime;
  }
  return 'jpg';
}

/** 去掉 file:// 前缀：blob-util 文件 API 需要纯路径 */
function stripFileScheme(uri: string): string {
  return uri.replace(/^file:\/\//, '');
}

/** 读取本地图片宽高（像素），供阅读页等比换算展示高度 */
function getImageSize(
  uri: string,
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    Image.getSize(
      uri,
      (width, height) => resolve({ width, height }),
      () => reject(new Error('读取图片尺寸失败')),
    );
  });
}

/** 导入单张已选图片：转换本地副本 → 复制到私有目录 → 取尺寸 → 入库 */
async function importOne(picked: DocumentPickerResponse): Promise<WallpaperItem> {
  const extension = resolveWallpaperExtension(picked.name, picked.type);
  const fileName = buildWallpaperFileName(extension);
  // keepLocalCopy 需要一个文件名：原文件名缺失时给一个占位名，最终名由 buildWallpaperFileName 决定
  const files: [FileToCopy] = [
    {
      uri: picked.uri,
      fileName: picked.name ?? `wallpaper_${Date.now()}.${extension}`,
    },
  ];
  const [copy] = await keepLocalCopy({ files, destination: 'cachesDirectory' });
  if (!copy || copy.status !== 'success') {
    throw new Error('读取所选图片失败');
  }
  const sourcePath = stripFileScheme(copy.localUri);
  const targetPath = getWallpaperPath(fileName);
  await ensureWallpapersDir();
  await fs.cp(sourcePath, targetPath);
  // 本地副本只是中转：复制完成后删除，减少缓存占用
  await fs.unlink(sourcePath).catch(() => {});
  try {
    const size = await getImageSize(`file://${targetPath}`);
    return await insertWallpaper({
      fileName,
      width: size.width,
      height: size.height,
    });
  } catch (error) {
    // 取尺寸或入库失败：删掉已复制的文件，避免残留孤儿文件
    await fs.unlink(targetPath).catch(() => {});
    throw error;
  }
}

/** 导入结果：成功入库的壁纸与失败张数 */
export type WallpaperImportResult = {
  imported: WallpaperItem[];
  failed: number;
};

/**
 * 选图并逐张导入。
 *
 * @returns 用户取消返回 null；否则返回成功列表与失败张数（单张失败不中断其余）
 */
export async function pickAndImportWallpapers(): Promise<WallpaperImportResult | null> {
  const picked = await pickWallpaperImages();
  if (!picked || picked.length === 0) {
    return null;
  }
  const imported: WallpaperItem[] = [];
  let failed = 0;
  // 串行导入：避免多张大图同时解码造成瞬时内存峰值
  for (const item of picked) {
    try {
      imported.push(await importOne(item));
    } catch {
      failed += 1;
    }
  }
  return { imported, failed };
}
