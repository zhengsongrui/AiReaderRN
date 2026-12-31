/**
 * 书架数据与操作 Hook
 *
 * - 负责扫描目录、恢复解析状态、导入与删除，页面只负责展示与弹交互。
 * - 出错统一用 Alert 提示，调用方无需再关心异常。
 * - 只做数据层，不涉及路由跳转（跳转仍由书架页负责）。
 */

import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import {
  clearBookParse,
  restoreParsedBook,
  startBookParse,
} from '../../../services/common/bookParseStore';
import {
  deleteBook,
  importBookFromPicker,
  listShelfBooks,
} from '../../../services/shelf';
import type { ShelfBook } from '../../../types/book.types';
import type { ShelfBooksResult } from '../types/shelfBooks.types';

/** 书架数据 Hook：对外暴露列表与导入 / 删除操作 */
export function useShelfBooks(): ShelfBooksResult {
  // null 表示首次扫描未完成，避免空态文案闪烁
  const [books, setBooks] = useState<ShelfBook[] | null>(null);
  // 导入中标记：ref 防止连点竞态，state 驱动按钮文案
  const [importing, setImporting] = useState(false);
  const importingRef = useRef(false);

  // 启动时扫描一次私有目录，并恢复已解析书籍的状态
  // 数据库预打开与默认设置初始化已由 App 的 initApp 负责，这里不再重复
  useEffect(() => {
    listShelfBooks()
      .then(list => {
        setBooks(list);
        // 只查数据库缓存，不重新解析，避免启动时批量占用
        list.forEach(book => {
          restoreParsedBook(book);
        });
      })
      .catch(() => Alert.alert('读取书架失败，请稍后重试'));
  }, []);

  // 首次进入页面的焦点回调跳过：挂载扫描已在上面发起，避免同一次进入扫描两遍
  const firstFocusRef = useRef(true);
  // 从其它页面（如 AI 精校页导入新书）返回书架时重新扫描，保证新条目立刻可见
  useFocusEffect(
    useCallback(() => {
      if (firstFocusRef.current) {
        firstFocusRef.current = false;
        return;
      }
      listShelfBooks()
        .then(list => setBooks(list))
        .catch(() => Alert.alert('读取书架失败，请稍后重试'));
    }, []),
  );

  // 导入：复制成功后启动解析，再重新扫描目录
  const importBook = async () => {
    // 导入中再次点击直接忽略：避免重复打开选择器与重复复制
    if (importingRef.current) {
      return;
    }
    importingRef.current = true;
    setImporting(true);
    try {
      const imported = await importBookFromPicker();
      // 用户取消：既不解析也不刷新
      if (!imported) {
        return;
      }
      // 先置为解析中再扫描，保证列表首次渲染就显示进度
      startBookParse(imported);
      setBooks(await listShelfBooks());
    } catch (error) {
      Alert.alert(
        '导入失败',
        error instanceof Error ? error.message : '请稍后重试',
      );
    } finally {
      // 无论取消还是失败都要复位，避免按钮永久处于导入中
      importingRef.current = false;
      setImporting(false);
    }
  };

  // 删除：先删文件，再清解析状态，最后重新扫描列表
  const removeBook = async (book: ShelfBook) => {
    try {
      await deleteBook(book.id);
      clearBookParse(book.id);
      setBooks(await listShelfBooks());
    } catch (error) {
      Alert.alert(
        '删除失败',
        error instanceof Error ? error.message : '请稍后重试',
      );
    }
  };

  // 重新扫描目录刷新列表：供本机精校等外部操作在生成新书后调用
  const refreshBooks = async () => {
    try {
      setBooks(await listShelfBooks());
    } catch {
      Alert.alert('读取书架失败，请稍后重试');
    }
  };

  return { books, importing, importBook, removeBook, refreshBooks };
}
