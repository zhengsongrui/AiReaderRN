/**
 * 正文内容高度估算单测
 *
 * - 校验全角 / 半角字符宽度估算、标题与留白计入、字号行距变化影响。
 */

import { estimateChapterContentHeight } from '../src/services/reader/readerScrollMetrics';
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
