/**
 * 分块读取与流式解码
 *
 * 只负责把私有 TXT 读成统一文本，不判断编码来源。
 */

import { TextDecoder } from 'text-encoding';
import { fs } from 'react-native-blob-util';

import type { BookEncoding } from '../../types/book';

/** 每次读取的字节数：64KB，避免一次性读入整本 */
const CHUNK_SIZE = 64 * 1024;

/** 业务编码名到 TextDecoder 标签的映射 */
const DECODER_LABEL: Record<BookEncoding, string> = {
  utf8: 'utf-8',
  gb18030: 'gb18030',
  utf16le: 'utf-16le',
  utf16be: 'utf-16be',
};

/** 按业务编码创建解码器；全量与流式解析共用，保证解码结果一致 */
export function createDecoder(encoding: BookEncoding): TextDecoder {
  return new TextDecoder(DECODER_LABEL[encoding]);
}

/**
 * 分块读取并流式解码整个文件。
 *
 * TextDecoder 的 stream 模式会把跨块的多字节序列缓存到下一次，
 * 因此块边界不会把中文切成乱码。
 */
export async function decodeFile(
  filePath: string,
  size: number,
  encoding: BookEncoding,
): Promise<string> {
  const decoder = createDecoder(encoding);
  const parts: string[] = [];
  let position = 0;

  while (position < size) {
    const length = Math.min(CHUNK_SIZE, size - position);
    const bytes = await fs.read(filePath, {
      position,
      length,
      encoding: 'bytes',
    });

    // 文件在读取过程中被截断时提前结束，避免死循环
    if (bytes.length === 0) {
      break;
    }

    parts.push(decoder.decode(bytes, { stream: true }));
    position += bytes.length;
  }

  // 取出流式解码器缓存的尾部
  parts.push(decoder.decode());

  return parts.join('');
}

/** 流式规范化器：分块剥掉文件头 BOM，并把换行统一为 \n */
export type StreamNormalizer = {
  /** 喂入一块解码文本，返回已规范化的部分（可能为空串） */
  push(chunk: string): string;
  /** 文本结束时取出挂起的换行，可能为空串 */
  flush(): string;
};

/**
 * 创建流式规范化器。
 *
 * 能处理被块边界切开的 \r\n：块尾的 \r 先挂起，
 * 下一块以 \n 开头时合并成一个换行。BOM 只在第一块开头剥掉一次。
 */
export function createStreamNormalizer(): StreamNormalizer {
  // 上一块末尾是否有未处理的 \r
  let pendingCR = false;
  // 是否还没处理过任何一块，用于只剥一次 BOM
  let first = true;

  return {
    push(chunk: string): string {
      let text = chunk;

      if (first) {
        first = false;
        text = text.replace(/^\uFEFF/, '');
      }

      if (text.length === 0) {
        return '';
      }

      if (pendingCR) {
        pendingCR = false;
        // 本块以 \n 开头说明上一块的 \r 属于 CRLF，丢掉这个 \n
        if (text.startsWith('\n')) {
          text = text.slice(1);
        }
        // 无论是否是 CRLF，挂起的 \r 都要补一个换行
        text = `\n${text}`;
      }

      // 块尾的 \r 无法判断后面是否紧跟 \n，先挂起
      if (text.endsWith('\r')) {
        pendingCR = true;
        text = text.slice(0, -1);
      }

      return text.replace(/\r\n?/g, '\n');
    },

    flush(): string {
      if (!pendingCR) {
        return '';
      }
      pendingCR = false;
      return '\n';
    },
  };
}
