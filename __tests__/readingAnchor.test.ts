/**
 * 阅读定位锚点单元测试
 *
 * 覆盖：总句数、句序号与段落下标互转、越界收敛、句文本提取。
 */

import type { ParagraphLayout } from '../src/types/reader.types';
import {
  clampSentenceIndex,
  countSentences,
  findParagraphBySentence,
  getSentenceText,
  paragraphStartSentence,
} from '../src/services/reader/readingAnchor';

/** 三段的章节：句序号依次为 0-1、2、3-5 */
const layout: ParagraphLayout[] = [
  { sentences: ['第一段第一句。', '第一段第二句。'] },
  { sentences: ['第二段第一句。'] },
  { sentences: ['第三段第一句。', '第三段第二句。', '第三段第三句。'] },
];

test('统计章内总句数', () => {
  expect(countSentences(layout)).toBe(6);
  expect(countSentences([])).toBe(0);
});

test('句序号换算所在段落下标', () => {
  expect(findParagraphBySentence(layout, 0)).toBe(0);
  expect(findParagraphBySentence(layout, 1)).toBe(0);
  expect(findParagraphBySentence(layout, 2)).toBe(1);
  expect(findParagraphBySentence(layout, 3)).toBe(2);
  expect(findParagraphBySentence(layout, 5)).toBe(2);
});

test('句序号越界或空章时找不到段落', () => {
  expect(findParagraphBySentence(layout, 6)).toBe(-1);
  expect(findParagraphBySentence(layout, -1)).toBe(-1);
  expect(findParagraphBySentence([], 0)).toBe(-1);
});

test('句序号越界时收敛到合法范围', () => {
  expect(clampSentenceIndex(layout, 99)).toBe(5);
  expect(clampSentenceIndex(layout, -5)).toBe(0);
  // 空章没有合法句，统一返回 0
  expect(clampSentenceIndex([], 3)).toBe(0);
});

test('段落下标换算该段首句序号', () => {
  expect(paragraphStartSentence(layout, 0)).toBe(0);
  expect(paragraphStartSentence(layout, 1)).toBe(2);
  expect(paragraphStartSentence(layout, 2)).toBe(3);
  // 越界段落下标夹取到总句数，作为章末位置
  expect(paragraphStartSentence(layout, 3)).toBe(6);
  expect(paragraphStartSentence(layout, 99)).toBe(6);
});

test('取指定句文本与原文一致', () => {
  expect(getSentenceText(layout, 0)).toBe('第一段第一句。');
  expect(getSentenceText(layout, 2)).toBe('第二段第一句。');
  expect(getSentenceText(layout, 5)).toBe('第三段第三句。');
});

test('非整数句序号按向下取整规则取句', () => {
  expect(getSentenceText(layout, 2.9)).toBe('第二段第一句。');
  expect(getSentenceText(layout, -0.1)).toBe('');
  expect(getSentenceText(layout, Number.NaN)).toBe('');
});

test('句序号越界时取到空串', () => {
  expect(getSentenceText(layout, -1)).toBe('');
  expect(getSentenceText(layout, 6)).toBe('');
  expect(getSentenceText([], 0)).toBe('');
});

test('中间空段落不影响后续句序号换算', () => {
  const withEmptyParagraph: ParagraphLayout[] = [
    { sentences: ['甲。'] },
    { sentences: [] },
    { sentences: ['乙。'] },
  ];

  expect(findParagraphBySentence(withEmptyParagraph, 1)).toBe(2);
  expect(paragraphStartSentence(withEmptyParagraph, 2)).toBe(1);
  expect(getSentenceText(withEmptyParagraph, 1)).toBe('乙。');
});
