/**
 * 本机精校 · 基础清理
 *
 * 只做确定性格式清理，不改动任何文字内容：
 * - 去掉 BOM 与零宽字符；
 * - CRLF / CR 统一为 LF；
 * - 制表符与全角空格按空白处理；
 * - 每行首尾去空白，连续空格折叠为一个；
 * - 连续空行合并为一个，并去掉首尾空行。
 *
 * 实现为「流式处理器」：文本块可以任意切分（跨块的行、跨块的换行都能正确拼接），
 * 逐块清洗后立刻切行，不产生中间整本字符串；同步入口只是把整篇文本当一个块喂进来，
 * 与大文件分片调度共用同一套规则。
 */

import { createStreamNormalizer } from '../../common/parse/textDecoder';

/** 零宽字符：BOM、零宽空格、零宽非连接符、零宽连接符 */
const ZERO_WIDTH = /[\u200B-\u200D\uFEFF]/g;

/** 控制字符：保留换行 \n，剔除其余不可见控制位（制表符在前面单独转空格） */
// 需要按码位剔除不可见控制字符，正则字面量由 no-control-regex 规则放行
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/** 单个文本块内的字符级清理：零宽字符、制表符、控制字符（都不跨块） */
function cleanChunk(chunk: string): string {
  return chunk
    .replace(ZERO_WIDTH, '')
    .replace(/\t/g, ' ')
    .replace(CONTROL_CHARS, '');
}

/** 单行内的空白整理：全角空格转普通空格、连续空格折叠、首尾去空白 */
function cleanLine(line: string): string {
  return line.replace(/\u3000/g, ' ').replace(/ {2,}/g, ' ').trim();
}

/** 清洗处理器：逐块喂入原始文本，finish 取出清理后的全部行 */
export type NormalizeTextProcessor = {
  /** 喂入原始文本块；块可以任意切分，跨块的行与换行符都能正确拼接 */
  pushChunk(chunk: string): void;
  /** 结束输入，取出清理后的行数组（已合并空行并去掉首尾空行） */
  finish(): string[];
};

/**
 * 创建清洗处理器。
 *
 * 内部三件事：
 * 1. 跨块统一 CRLF 并剥掉首块 BOM（复用解析链路的同一实现）；
 * 2. 块内字符级清理；
 * 3. 按换行切行，做行级空白整理与空行合并。
 */
export function createNormalizeTextProcessor(): NormalizeTextProcessor {
  const normalizer = createStreamNormalizer();
  // 未完成的行：末尾还没有换行符，等下一块续上
  let buffer = '';
  const lines: string[] = [];
  // 上一输出行是否为空行：用于把连续空行压成一个
  let prevBlank = false;

  /** 收下一行：空行合并、行级空白整理都在这里完成 */
  const emitLine = (rawLine: string): void => {
    const line = cleanLine(rawLine);

    if (line.length === 0) {
      // 连续空行只保留一个；首部空行直接丢弃
      if (lines.length > 0 && !prevBlank) {
        lines.push('');
        prevBlank = true;
      }
      return;
    }

    lines.push(line);
    prevBlank = false;
  };

  /** 把已清洗的一块切成完整行后逐行处理，尾部不完整的行留在 buffer */
  const pushCleanedChunk = (cleaned: string): void => {
    if (cleaned.length === 0) {
      return;
    }

    let consumed = 0;
    for (;;) {
      const newlineIndex = cleaned.indexOf('\n', consumed);
      if (newlineIndex === -1) {
        break;
      }
      // 行首可能接着上一块挂下来的半行，先拼成完整行再清理
      emitLine(buffer + cleaned.slice(consumed, newlineIndex));
      buffer = '';
      consumed = newlineIndex + 1;
    }

    if (consumed < cleaned.length) {
      buffer += cleaned.slice(consumed);
    }
  };

  return {
    pushChunk(chunk: string): void {
      if (chunk.length === 0) {
        return;
      }
      // 跨块统一换行与剥 BOM 后再做块内字符级清理
      pushCleanedChunk(cleanChunk(normalizer.push(chunk)));
    },
    finish(): string[] {
      // 取出跨块挂起的换行
      const tail = normalizer.flush();
      if (tail.length > 0) {
        pushCleanedChunk(cleanChunk(tail));
      }
      // 文本末尾没有换行符时，buffer 里就是最后一行
      if (buffer.length > 0) {
        emitLine(buffer);
        buffer = '';
      }
      // 去掉末尾空行，与「按行清理后去掉首尾空行」的口径一致
      while (lines.length > 0 && lines[lines.length - 1] === '') {
        lines.pop();
      }
      return lines;
    },
  };
}

/** 清理全文格式，返回规范化后的文本（一段一行、LF 换行） */
export function normalizeText(input: string): string {
  if (input.length === 0) {
    return '';
  }
  const processor = createNormalizeTextProcessor();
  processor.pushChunk(input);
  return processor.finish().join('\n');
}
