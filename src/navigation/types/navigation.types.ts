/**
 * 路由参数表
 *
 * - 页面跳转只依赖这里的参数定义，页面之间不互相 import。
 * - 阅读页只需要一本书的条目信息，因此直接把 ShelfBook 放进参数里，
 *   避免阅读页再去扫目录或查数据库。
 */

import type { ShelfBook } from '../../types/book.types';

/** 设置页 tab 标识：听书设置 / 缓存管理 / 壁纸管理 / 精校设置，路由参数与设置页共用同一份定义 */
export type SettingsTabKey = 'listen' | 'cache' | 'wallpaper' | 'proofread';

/** 根栈路由：书架（无参数）、阅读页（带一本书）、设置页（可带初始 tab）与音频管理页（带一本书） */
export type RootStackParamList = {
  Shelf: undefined;
  Reader: { book: ShelfBook };
  /** 设置页：tab 指定打开时直接切到该 tab（阅读设置弹窗的壁纸设置入口用）；不传保持页面当前 tab */
  Settings: { tab?: SettingsTabKey } | undefined;
  /** 音频管理页：阅读页「音频下载」入口与设置页「缓存管理」入口都带同一本书进入 */
  AudioManager: { book: ShelfBook };
  /** AI 精校页：书架条目菜单进入时带一本书预选；设置页「精校设置」入口不带参数 */
  AiProofread: { book?: ShelfBook } | undefined;
};
