/**
 * 书签摘要单元测试
 *
 * 覆盖：空白清理、长度边界、超长截断。
 */

import {
  BOOKMARK_EXCERPT_LIMIT,
  createBookmarkExcerpt,
} from '../src/services/reader/bookmarkText';

test('去掉句子首尾空白', () => {
  expect(createBookmarkExcerpt('  他走了。  ')).toBe('他走了。');
});

test('未超过上限时原样返回', () => {
  const text = '甲'.repeat(BOOKMARK_EXCERPT_LIMIT);
  expect(createBookmarkExcerpt(text)).toBe(text);
});

test('超过上限时截断并追加省略号', () => {
  const text = '乙'.repeat(BOOKMARK_EXCERPT_LIMIT + 1);
  expect(createBookmarkExcerpt(text)).toBe(
    `${'乙'.repeat(BOOKMARK_EXCERPT_LIMIT)}…`,
  );
});

test('空句子返回空串', () => {
  expect(createBookmarkExcerpt('   ')).toBe('');
});
