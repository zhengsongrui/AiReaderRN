/**
 * 正文内容高度估算与视窗中线段落定位单测
 *
 * - 校验全角 / 半角字符宽度估算、标题与留白计入、字号行距变化影响；
 * - 校验按滚动偏移与视口高度求视窗垂直中线所在段落。
 */

import {
  estimateChapterContentHeight,
  findParagraphAtViewportCenter,
} from '../src/services/reader/readerScrollMetrics';
import type { ParagraphLayout, ReaderSettings } from '../src/types/reader.types';

/** 基准设置：字号 10、行高 20、段距 10，便于计算整数结果 */
const SETTINGS: ReaderSettings = {
  backgroundColor: '#F5EFE0',
  backgroundOpacity: 1,
  fontSize: 10,
  fontWeight: 'normal',
  fontColor: '#1D2129',
  lineHeight: 20,
  paragraphSpacing: 10,
};

/** 构造单段排版数据 */
function paragraphOf(...sentences: string[]): ParagraphLayout {
  return { sentences };
}

describe('estimateChapterContentHeight', () => {
  test('全角字符按字号估算宽度并换算行数', () => {
    // 10 个汉字宽 100，正好 1 行；20 个汉字宽 200，占 2 行
    const paragraphs = [
      paragraphOf('一二三四五六七八九十'),
      paragraphOf('一二三四五六七八九十一二三四五六七八九十'),
    ];
    const height = estimateChapterContentHeight({
      paragraphs,
      chapterTitle: '',
      contentWidth: 100,
      settings: SETTINGS,
      paddingTop: 0,
      paddingBottom: 0,
    });
    // 第一段 20 + 10，第二段 40 + 10
    expect(height).toBe(80);
  });

  test('半角字符按半角宽度估算宽度', () => {
    // 21 个半角字符宽 105，超过 100 占 2 行
    const height = estimateChapterContentHeight({
      paragraphs: [paragraphOf('abcdefghijklmnopqrstu')],
      chapterTitle: '',
      contentWidth: 100,
      settings: SETTINGS,
      paddingTop: 0,
      paddingBottom: 0,
    });
    expect(height).toBe(20 * 2 + 10);
  });

  test('章节标题与上下留白计入总高度', () => {
    // 两个汉字标题宽 36 <= 100，占 1 行：24 + 12 下边距
    const height = estimateChapterContentHeight({
      paragraphs: [],
      chapterTitle: '标题',
      contentWidth: 100,
      settings: SETTINGS,
      paddingTop: 5,
      paddingBottom: 7,
    });
    expect(height).toBe(5 + 24 + 12 + 7);
  });

  test('字号、行高与段距增大时内容高度增加', () => {
    const base = estimateChapterContentHeight({
      paragraphs: [paragraphOf('一二三四五六七八九十')],
      chapterTitle: '',
      contentWidth: 100,
      settings: SETTINGS,
      paddingTop: 0,
      paddingBottom: 0,
    });
    const larger = estimateChapterContentHeight({
      paragraphs: [paragraphOf('一二三四五六七八九十')],
      chapterTitle: '',
      contentWidth: 100,
      settings: { ...SETTINGS, lineHeight: 30, paragraphSpacing: 20 },
      paddingTop: 0,
      paddingBottom: 0,
    });
    expect(larger).toBeGreaterThan(base);
  });
});

describe('findParagraphAtViewportCenter', () => {
  test('按滚动偏移与视口高度定位中线所在段落', () => {
    const paragraphs = [
      paragraphOf('一二三四五六七八九十'),
      paragraphOf('一二三四五六七八九十'),
      paragraphOf('一二三四五六七八九十'),
    ];
    const base = {
      paragraphs,
      chapterTitle: '',
      contentWidth: 100,
      settings: SETTINGS,
      paddingTop: 0,
    };
    // 三段各高 30，中线依次落在 0~30 / 30~60 / 60~90
    expect(
      findParagraphAtViewportCenter({
        ...base,
        viewportHeight: 10,
        scrollOffset: 0,
      }),
    ).toBe(0);
    expect(
      findParagraphAtViewportCenter({
        ...base,
        viewportHeight: 10,
        scrollOffset: 35,
      }),
    ).toBe(1);
    expect(
      findParagraphAtViewportCenter({
        ...base,
        viewportHeight: 10,
        scrollOffset: 70,
      }),
    ).toBe(2);
    // 中线超出底部时归到末段
    expect(
      findParagraphAtViewportCenter({
        ...base,
        viewportHeight: 10,
        scrollOffset: 1000,
      }),
    ).toBe(2);
  });

  test('章节标题与顶部留白计入中线坐标', () => {
    const paragraphs = [
      paragraphOf('一二三四五六七八九十'),
      paragraphOf('一二三四五六七八九十'),
    ];
    const base = {
      paragraphs,
      chapterTitle: '标题',
      contentWidth: 100,
      settings: SETTINGS,
      paddingTop: 14,
    };
    // 标题高 24 + 12 = 36，加上顶部留白 14，首段从 50 开始，两段各高 30
    expect(
      findParagraphAtViewportCenter({
        ...base,
        viewportHeight: 20,
        scrollOffset: 60,
      }),
    ).toBe(0);
    expect(
      findParagraphAtViewportCenter({
        ...base,
        viewportHeight: 20,
        scrollOffset: 90,
      }),
    ).toBe(1);
  });

  test('多行段落按估算高度定位', () => {
    // 首段 20 个汉字占 2 行：40 + 10 = 50；次段 1 行：20 + 10 = 30
    const paragraphs = [
      paragraphOf('一二三四五六七八九十一二三四五六七八九十'),
      paragraphOf('一二三四五六七八九十'),
    ];
    const base = {
      paragraphs,
      chapterTitle: '',
      contentWidth: 100,
      settings: SETTINGS,
      paddingTop: 0,
      scrollOffset: 0,
    };
    expect(
      findParagraphAtViewportCenter({ ...base, viewportHeight: 80 }),
    ).toBe(0);
    expect(
      findParagraphAtViewportCenter({ ...base, viewportHeight: 120 }),
    ).toBe(1);
  });

  test('空正文返回 -1', () => {
    expect(
      findParagraphAtViewportCenter({
        paragraphs: [],
        chapterTitle: '',
        contentWidth: 100,
        settings: SETTINGS,
        paddingTop: 0,
        viewportHeight: 100,
        scrollOffset: 0,
      }),
    ).toBe(-1);
  });
});
