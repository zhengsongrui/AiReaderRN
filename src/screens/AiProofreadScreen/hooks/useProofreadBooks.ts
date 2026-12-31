/**
 * AI 精校页 · 书籍选择 Hook
 *
 * - 扫描书架目录取书籍列表，维护当前选中的书。
 * - 路由带入的书作为初始选中项（从书架条目菜单进入时自动预选）。
 */

import { useEffect, useState } from 'react';

import { listShelfBooks } from '../../../services/shelf';
import type { ShelfBook } from '../../../types/book.types';
import type { ProofreadBooksState } from '../types/proofread.types';

/**
 * 书籍选择 Hook。
 * @param initialBook 路由带入的书（可选），作为初始选中项
 */
export function useProofreadBooks(
  initialBook?: ShelfBook,
): ProofreadBooksState {
  // null 表示首次扫描未完成，避免空态文案闪烁
  const [books, setBooks] = useState<ShelfBook[] | null>(null);
  // 当前选中的书 id：默认取路由带入的书
  const [selectedId, setSelectedId] = useState<string | null>(
    initialBook?.id ?? null,
  );

  // 挂载时扫描一次书架目录；扫描失败保持空态（页面给出提示，不弹窗打断）
  useEffect(() => {
    listShelfBooks()
      .then(list => setBooks(list))
      .catch(() => setBooks([]));
  }, []);

  // 选中项以书架列表为准；书架里找不到（例如书已被删除）视为未选
  const selectedBook = books?.find(book => book.id === selectedId) ?? null;

  return {
    books,
    selectedId,
    selectedBook,
    selectBook: (book: ShelfBook) => setSelectedId(book.id),
  };
}
