/**
 * 删除书籍服务单元测试
 *
 * 覆盖：调用 unlink 删除正文文件；删除失败转成统一提示文案。
 */

import { fs } from 'react-native-blob-util';

import { deleteBook } from '../src/services/shelfLibrary';

/** 把 mock 后的 fs 收窄成测试需要的 unlink */
const mockedFs = fs as unknown as { unlink: jest.Mock };

beforeEach(() => {
  mockedFs.unlink.mockClear();
});

test('删除书籍会移除对应文件', async () => {
  await deleteBook('/mock/documents/books/a.txt');
  expect(mockedFs.unlink).toHaveBeenCalledWith('/mock/documents/books/a.txt');
});

test('删除失败时抛出统一提示文案', async () => {
  mockedFs.unlink.mockRejectedValueOnce(new Error('boom'));
  await expect(deleteBook('/mock/documents/books/b.txt')).rejects.toThrow(
    '删除失败，请稍后重试',
  );
});
