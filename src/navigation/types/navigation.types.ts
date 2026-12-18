/**
 * 路由参数表
 *
 * - 页面跳转只依赖这里的参数定义，页面之间不互相 import。
 * - 阅读页只需要一本书的条目信息，因此直接把 ShelfBook 放进参数里，
 *   避免阅读页再去扫目录或查数据库。
 */

import type { ShelfBook } from '../../types/book.types';

/** 根栈路由：书架（无参数）、阅读页（带一本书）与设置页（无参数） */
export type RootStackParamList = {
  Shelf: undefined;
  Reader: { book: ShelfBook };
  Settings: undefined;
};
