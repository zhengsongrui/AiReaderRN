/**
 * 解析结果读写类型
 *
 * - 只服务 db/parsedBookRepo 的读写入参与返回值。
 * - books 表存缓存校验信息（大小 / 修改时间 / 编码）与解析完成标记。
 */

import type { BookEncoding } from '../../types/book.types';

/** 命中缓存时返回的信息 */
export type ParsedBookRecord = {
  /** 解析时识别出的编码 */
  encoding: BookEncoding;
};

/** 写入 books 表所需的文件元信息 */
export type ParsedBookMeta = {
  /** 书籍键：文件名去掉 .txt */
  key: string;
  /** 源文件绝对路径 */
  path: string;
  /** 源文件大小 */
  size: number;
  /** 源文件最后修改时间，毫秒 */
  mtime: number;
};

/** 解析开始时的入参：元信息 + 识别出的编码 */
export type BeginParsedBookInput = ParsedBookMeta & {
  /** 识别出的编码 */
  encoding: BookEncoding;
};
