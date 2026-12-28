/**
 * 壁纸导入纯函数单元测试
 *
 * 覆盖：扩展名解析（文件名后缀优先 / MIME 推导 / 回落 jpg）。
 */

import { resolveWallpaperExtension } from '../src/services/reader/wallpaper/wallpaperImporter';

test('优先采用文件名后缀并转为小写', () => {
  expect(resolveWallpaperExtension('photo.PNG', 'image/png')).toBe('png');
  expect(resolveWallpaperExtension('a.b.webp', null)).toBe('webp');
  expect(resolveWallpaperExtension('cover.HEIC', 'image/heic')).toBe('heic');
});

test('没有后缀时由 MIME 推导，jpeg 归一 jpg，都不行回落 jpg', () => {
  expect(resolveWallpaperExtension('noext', 'image/png')).toBe('png');
  expect(resolveWallpaperExtension('noext', 'image/jpeg')).toBe('jpg');
  // 非图片 MIME 与空信息：回落 jpg
  expect(resolveWallpaperExtension(null, null)).toBe('jpg');
  expect(resolveWallpaperExtension('noext', 'application/octet-stream')).toBe(
    'jpg',
  );
});
