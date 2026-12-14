/**
 * 文本编码识别
 *
 * 只根据文件头字节判断编码：
 * BOM 优先，其次严格 UTF-8 校验，最后回退 GB18030。
 */

import type { BookEncoding } from '../../../types/book.types';

/** UTF-8 序列检查结果 */
type Utf8Check = {
  /** valid 合法；incomplete 采样末尾被截断；invalid 明确非法 */
  status: 'valid' | 'incomplete' | 'invalid';
  /** 合法序列占用的字节数 */
  length: number;
};

/**
 * 检查从 index 开始的一个 UTF-8 序列。
 *
 * 允许序列在采样末尾被截断，返回 incomplete；
 * 明确的非法首字节或非法后续字节返回 invalid。
 */
function checkUtf8Sequence(bytes: Uint8Array, index: number): Utf8Check {
  const first = bytes[index];

  // ASCII：单字节直接合法
  if (first <= 0x7f) {
    return { status: 'valid', length: 1 };
  }

  // 后续字节数量与首字节允许的第二字节范围
  let continuationCount: number;
  let secondMin = 0x80;
  let secondMax = 0xbf;

  if (first >= 0xc2 && first <= 0xdf) {
    // 两字节序列
    continuationCount = 1;
  } else if (first === 0xe0) {
    // 三字节序列，第二字节必须为 A0-BF，避免过长编码
    continuationCount = 2;
    secondMin = 0xa0;
  } else if (
    (first >= 0xe1 && first <= 0xec) ||
    first === 0xee ||
    first === 0xef
  ) {
    // 常规三字节序列
    continuationCount = 2;
  } else if (first === 0xed) {
    // 三字节序列，第二字节限制在 80-9F，排除代理区
    continuationCount = 2;
    secondMax = 0x9f;
  } else if (first === 0xf0) {
    // 四字节序列，第二字节必须为 90-BF
    continuationCount = 3;
    secondMin = 0x90;
  } else if (first >= 0xf1 && first <= 0xf3) {
    // 常规四字节序列
    continuationCount = 3;
  } else if (first === 0xf4) {
    // 四字节序列，第二字节限制在 80-8F，避免超出 Unicode 上限
    continuationCount = 3;
    secondMax = 0x8f;
  } else {
    // 80-C1 与 F5-FF 不能作为 UTF-8 首字节
    return { status: 'invalid', length: 0 };
  }

  for (let offset = 1; offset <= continuationCount; offset += 1) {
    const position = index + offset;

    // 采样末尾不足一个完整序列：视为被截断
    if (position >= bytes.length) {
      return { status: 'incomplete', length: 0 };
    }

    const byte = bytes[position];
    if (offset === 1) {
      if (byte < secondMin || byte > secondMax) {
        return { status: 'invalid', length: 0 };
      }
    } else if (byte < 0x80 || byte > 0xbf) {
      return { status: 'invalid', length: 0 };
    }
  }

  return { status: 'valid', length: continuationCount + 1 };
}

/** 判断一段字节是否为合法 UTF-8；允许末尾存在被截断的序列 */
function isValidUtf8(bytes: Uint8Array): boolean {
  let index = 0;

  while (index < bytes.length) {
    const result = checkUtf8Sequence(bytes, index);

    if (result.status === 'invalid') {
      return false;
    }
    if (result.status === 'incomplete') {
      return true;
    }

    index += result.length;
  }

  return true;
}

/**
 * 根据文件头字节识别编码。
 *
 * 优先级：BOM > UTF-8 严格校验 > GB18030 兜底。
 */
export function detectEncoding(head: Uint8Array): BookEncoding {
  // UTF-8 BOM
  if (
    head.length >= 3 &&
    head[0] === 0xef &&
    head[1] === 0xbb &&
    head[2] === 0xbf
  ) {
    return 'utf8';
  }

  // UTF-16LE BOM
  if (head.length >= 2 && head[0] === 0xff && head[1] === 0xfe) {
    return 'utf16le';
  }

  // UTF-16BE BOM
  if (head.length >= 2 && head[0] === 0xfe && head[1] === 0xff) {
    return 'utf16be';
  }

  // 无 BOM：合法 UTF-8 按 UTF-8 处理，否则回退 GB18030
  return isValidUtf8(head) ? 'utf8' : 'gb18030';
}
