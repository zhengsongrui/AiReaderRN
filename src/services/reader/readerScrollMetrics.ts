/**
 * 正文内容高度估算
 *
 * - 只服务阅读页正文滚动条，归档在 reader 场景。
 * - FlatList 开启虚拟化时，onContentSizeChange 只统计已渲染段落与估算占位，
 *   内容高度会随滚动持续变化，滑块长度会越滚越短；这里按段落文本与实际排版参数
 *   一次性估算整章高度，进入章节即可得到稳定结果。
 * - 纯函数，不依赖 React Native，便于单测。
 */

import type { ParagraphLayout, ReaderSettings } from '../../types/reader.types';

/** 章节标题字号 / 行高 / 下边距：与阅读页 chapterTitle 样式保持一致 */
const CHAPTER_TITLE_FONT_SIZE = 18;
const CHAPTER_TITLE_LINE_HEIGHT = 24;
const CHAPTER_TITLE_MARGIN_BOTTOM = 12;

/** 半角字符宽度系数：按 0.5em 估算，全角字符按 1em 估算 */
const HALF_WIDTH_RATIO = 0.5;

/** 判断是否为全角字符：汉字、全角标点、假名、韩文与 emoji 等按全角宽度估算 */
function isFullWidth(code: number): boolean {
  return code >= 0x2e80 || (code >= 0x1100 && code <= 0x115f);
}

/**
 * 按字符宽度估算文本占用行数。
 *
 * - 文本宽度逐字符累加，全角按 1 个字号宽、半角按 0.5 个字号宽；
 * - 空文本或不足一行都至少占一行，避免出现 0 高度。
 */
function estimateTextLines(
  text: string,
  fontSize: number,
  contentWidth: number,
): number {
  let textWidth = 0;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    textWidth += fontSize * (isFullWidth(code) ? 1 : HALF_WIDTH_RATIO);
  }
  const usableWidth = Math.max(contentWidth, 1);
  return Math.max(1, Math.ceil(textWidth / usableWidth));
}

/** 估算章节标题高度：空标题不占高度，否则按标题行数 + 下边距计算 */
function estimateTitleHeight(chapterTitle: string, contentWidth: number): number {
  if (chapterTitle.length === 0) {
    return 0;
  }
  const lines = estimateTextLines(
    chapterTitle,
    CHAPTER_TITLE_FONT_SIZE,
    contentWidth,
  );
  return lines * CHAPTER_TITLE_LINE_HEIGHT + CHAPTER_TITLE_MARGIN_BOTTOM;
}

/** 估算单段高度：行数 × 行高 + 段间距 */
function estimateParagraphHeight(
  paragraph: ParagraphLayout,
  contentWidth: number,
  settings: ReaderSettings,
): number {
  const text = paragraph.sentences.join('');
  const lines = estimateTextLines(text, settings.fontSize, contentWidth);
  return lines * settings.lineHeight + settings.paragraphSpacing;
}

/** 估算整章正文内容高度的入参 */
type ChapterContentHeightParams = {
  /** 当前章段落排版 */
  paragraphs: ParagraphLayout[];
  /** 章节标题文本 */
  chapterTitle: string;
  /** 正文可用宽度：屏幕宽减去左右内边距 */
  contentWidth: number;
  /** 当前阅读外观设置：决定字号 / 行高 / 段距 */
  settings: ReaderSettings;
  /** 列表内容区顶部留白：含浮层顶栏高度与阅读边距 */
  paddingTop: number;
  /** 列表内容区底部留白：含浮层翻章栏高度与阅读边距 */
  paddingBottom: number;
};

/**
 * 估算整章正文内容总高度。
 *
 * 构成：列表上下留白 + 章节标题高度 + 各段行数 × 行高 + 段间距。
 * 用于滚动条滑块长度与位置计算，不参与列表实际布局。
 */
export function estimateChapterContentHeight({
  paragraphs,
  chapterTitle,
  contentWidth,
  settings,
  paddingTop,
  paddingBottom,
}: ChapterContentHeightParams): number {
  const paragraphsHeight = paragraphs.reduce(
    (total, paragraph) =>
      total + estimateParagraphHeight(paragraph, contentWidth, settings),
    0,
  );
  return (
    paddingTop +
    estimateTitleHeight(chapterTitle, contentWidth) +
    paragraphsHeight +
    paddingBottom
  );
}

/** 视窗中线段落定位入参 */
type ViewportCenterParagraphParams = {
  /** 当前章段落排版 */
  paragraphs: ParagraphLayout[];
  /** 章节标题文本 */
  chapterTitle: string;
  /** 正文可用宽度：屏幕宽减去左右内边距 */
  contentWidth: number;
  /** 当前阅读外观设置：决定字号 / 行高 / 段距 */
  settings: ReaderSettings;
  /** 列表内容区顶部留白：含浮层顶栏高度与阅读边距 */
  paddingTop: number;
  /** 正文视口高度 */
  viewportHeight: number;
  /** 当前滚动偏移 */
  scrollOffset: number;
};

/**
 * 求视窗垂直中线所在段落下标。
 *
 * - 复用与滚动条一致的排版估算，把屏幕中线换算为内容坐标后逐段累加；
 * - 中线落在顶部留白或标题区时归到首段，落到底部或页尾时归到尾段；
 * - 空正文返回 -1，由调用方决定是否允许收藏。
 */
export function findParagraphAtViewportCenter({
  paragraphs,
  chapterTitle,
  contentWidth,
  settings,
  paddingTop,
  viewportHeight,
  scrollOffset,
}: ViewportCenterParagraphParams): number {
  if (paragraphs.length === 0) {
    return -1;
  }

  const centerY = scrollOffset + viewportHeight / 2;
  let cursorY =
    paddingTop + estimateTitleHeight(chapterTitle, contentWidth);

  for (let index = 0; index < paragraphs.length; index += 1) {
    cursorY += estimateParagraphHeight(
      paragraphs[index],
      contentWidth,
      settings,
    );
    if (centerY < cursorY) {
      return index;
    }
  }
  return paragraphs.length - 1;
}
