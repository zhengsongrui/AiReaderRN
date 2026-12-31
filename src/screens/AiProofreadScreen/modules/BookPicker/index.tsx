/**
 * AI 精校页 · 书籍选择区
 *
 * - 单选书架里的书；从书架条目菜单进入时由页面预选该书。
 * - 只做展示与回调，扫描与选中状态在 useProofreadBooks。
 */

import { Pressable, Text, View } from 'react-native';

import type { ShelfBook } from '../../../../types/book.types';
import { styles } from './styles';

/** 书籍选择区属性 */
type BookPickerProps = {
  /** 书架书籍；null 表示首次扫描未完成 */
  books: ShelfBook[] | null;
  /** 当前选中的书 id；null 表示未选 */
  selectedId: string | null;
  /** 选中某本书 */
  onSelect: (book: ShelfBook) => void;
  /** 精校任务进行中：禁止换书 */
  jobRunning: boolean;
};

/** 书籍选择区：标题 + 书单（书名 + 大小） */
function BookPicker({
  books,
  selectedId,
  onSelect,
  jobRunning,
}: BookPickerProps) {
  return (
    <View style={styles.section}>
      <Text style={styles.title}>选择书籍</Text>

      {books === null ? (
        <Text style={styles.hint}>正在读取书架…</Text>
      ) : books.length === 0 ? (
        <Text style={styles.hint}>书架暂无书籍，请先在书架页导入 TXT</Text>
      ) : (
        books.map(book => {
          const selected = book.id === selectedId;
          return (
            <Pressable
              key={book.id}
              style={[styles.bookRow, selected && styles.bookRowSelected]}
              onPress={() => onSelect(book)}
              disabled={jobRunning}
              accessibilityRole="button"
              accessibilityLabel={`选择书籍 ${book.name}`}
              accessibilityState={{ selected }}
            >
              <View style={styles.bookInfo}>
                <Text
                  style={[styles.bookName, selected && styles.bookNameSelected]}
                  numberOfLines={1}
                >
                  {book.name}
                </Text>
                <Text style={styles.bookSize}>{book.sizeText}</Text>
              </View>
              {selected ? <Text style={styles.selectedMark}>已选</Text> : null}
            </Pressable>
          );
        })
      )}
    </View>
  );
}

export default BookPicker;
