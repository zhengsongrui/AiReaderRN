/**
 * 阅读定位锚点（纯函数）
 *
 * - 定位语义统一为“章 + 句”：进度、书签、后续朗读都使用同一套锚点。
 * - 只做句序号与段落下标之间的换算，不依赖 React Native，便于单测。
 * - 段落是虚拟列表的滚动单位，句是记录与朗读单位；恢复时滚到目标句所在段。
 */

import type { ParagraphLayout } from '../../types/reader.types';

/** 章内总句数；空章返回 0 */
export function countSentences(layout: ParagraphLayout[]): number {
  return layout.reduce((total, paragraph) => total + paragraph.sentences.length, 0);
}

/**
 * 把句序号收敛到当前章的合法范围。
 *
 * - 越界或非法数字一律夹取；
 * - 空章没有合法句，统一返回 0，由调用方决定是否滚动。
 */
export function clampSentenceIndex(
  layout: ParagraphLayout[],
  sentenceIndex: number,
): number {
  const total = countSentences(layout);
  if (total === 0 || !Number.isFinite(sentenceIndex)) {
    return 0;
  }
  const safeIndex = Math.floor(sentenceIndex);
  return Math.min(Math.max(safeIndex, 0), total - 1);
}

/**
 * 句序号换算所在段落下标。
 *
 * @returns 段落下标；句序号越界或空章时返回 -1
 */
export function findParagraphBySentence(
  layout: ParagraphLayout[],
  sentenceIndex: number,
): number {
  if (!Number.isFinite(sentenceIndex) || sentenceIndex < 0) {
    return -1;
  }

  let remaining = Math.floor(sentenceIndex);
  for (let paragraphIndex = 0; paragraphIndex < layout.length; paragraphIndex += 1) {
    const sentenceCount = layout[paragraphIndex].sentences.length;
    if (remaining < sentenceCount) {
      return paragraphIndex;
    }
    remaining -= sentenceCount;
  }
  return -1;
}

/**
 * 段落下标换算该段首句在章内的句序号。
 *
 * 可视区变化时用它把“当前段”转成可持久化的句锚点。
 * 段落下标越界时夹取到合法范围，空章返回 0。
 */
export function paragraphStartSentence(
  layout: ParagraphLayout[],
  paragraphIndex: number,
): number {
  const safeIndex = Math.min(
    Math.max(Math.floor(paragraphIndex), 0),
    layout.length,
  );
  let sentenceIndex = 0;
  for (let i = 0; i < safeIndex; i += 1) {
    sentenceIndex += layout[i].sentences.length;
  }
  return sentenceIndex;
}

/**
 * 取指定句的文本。
 *
 * 供后续书签摘要、朗读取句复用；句序号越界时返回空串。
 */
export function getSentenceText(
  layout: ParagraphLayout[],
  sentenceIndex: number,
): string {
  // 与 findParagraphBySentence 保持同一取整规则，避免浮点句序号定位到段落却取不到句
  const safeIndex = Number.isFinite(sentenceIndex)
    ? Math.floor(sentenceIndex)
    : -1;
  const paragraphIndex = findParagraphBySentence(layout, safeIndex);
  if (paragraphIndex < 0) {
    return '';
  }
  const start = paragraphStartSentence(layout, paragraphIndex);
  return layout[paragraphIndex].sentences[safeIndex - start] ?? '';
}
