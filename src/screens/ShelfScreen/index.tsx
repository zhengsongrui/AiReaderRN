/**
 * 书架页
 *
 * - 数据源：应用私有目录 books/ 中的 TXT 文件。
 * - 导入：复制成功后重新扫描目录。
 * - 跳转：点击条目通过路由进入阅读页，本页不持有阅读页任何状态。
 */

import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getDb } from '../../db';
import {
  clearBookParse,
  restoreParsedBook,
  startBookParse,
} from '../../services/bookParseStore';
import type { RootStackParamList } from '../../navigation/types';
import {
  deleteBook,
  importBookFromPicker,
  listShelfBooks,
} from '../../services/shelfLibrary';
import type { ShelfBook } from '../../types/book';
import BookMoreSheet from './modules/BookMoreSheet';
import ShelfBookRow from './modules/ShelfBookRow';
import { styles } from './styles';

function ShelfScreen() {
  // 安全区插值：头部顶部避让状态栏 / 刘海；底部按钮避让底部手势区
  const insets = useSafeAreaInsets();
  // 路由导航对象：只用来跳转阅读页
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  // null 表示首次扫描未完成，避免空态文案闪烁
  const [books, setBooks] = useState<ShelfBook[] | null>(null);

  // 当前打开更多操作菜单的书；null 表示菜单关闭
  const [moreBook, setMoreBook] = useState<ShelfBook | null>(null);

  // 启动时扫描一次私有目录，并恢复已解析书籍的状态
  useEffect(() => {
    // 预打开数据库：让建表与迁移在启动阶段就执行，问题提前暴露而不是等首次解析
    getDb().catch(() => {});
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

  // 点击导入：复制成功后启动解析，再重新扫描目录
  const handleImport = async () => {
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
    }
  };

  // 删除一本书：先删文件，再清解析状态，最后重新扫描列表
  const handleDelete = async (book: ShelfBook) => {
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

  // 点击条目：先启动后台解析，再跳转阅读页；解析中也能读到已封章的章节
  const handleOpen = (book: ShelfBook) => {
    startBookParse(book);
    navigation.navigate('Reader', { book });
  };

  // 点击"···"：只记录目标书并打开更多操作菜单，具体操作由菜单选择
  const handlePressMore = (book: ShelfBook) => {
    setMoreBook(book);
  };

  // 菜单里点"删除"：保持原有逻辑，在菜单之上弹确认框，确认或取消后再关闭菜单
  const handleRequestDelete = (book: ShelfBook) => {
    Alert.alert(book.name, undefined, [
      { text: '取消', style: 'cancel', onPress: () => setMoreBook(null) },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          setMoreBook(null);
          handleDelete(book);
        },
      },
    ]);
  };

  return (
    <View style={styles.screen}>
      {/* 头部标题栏：paddingTop 避让状态栏 / 刘海 */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Text style={styles.title}>书架</Text>
      </View>

      {/* 书籍列表区：虚拟化容器占满可用高度，条目不足时撑满以便空态内容居中 */}
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.listContent}
        data={books ?? []}
        keyExtractor={book => book.id}
        renderItem={({ item }) => (
          <ShelfBookRow
            book={item}
            onPress={handleOpen}
            onPressMore={handlePressMore}
          />
        )}
        // 分隔线组件以模块级稳定引用传入，避免每次渲染重建组件类型
        ItemSeparatorComponent={ListSeparator}
        // 首次扫描完成且目录中没有 TXT 文件时展示空态
        ListEmptyComponent={
          books === null ? undefined : (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>书架空空如也</Text>
              <Text style={styles.emptyHint}>点击下方按钮导入你的第一本小说</Text>
            </View>
          )
        }
      />

      {/* 底部固定"导入"主按钮：点击复制 TXT 到私有目录 */}
      <View style={[styles.importBar, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable style={styles.importButton} onPress={handleImport}>
          <Text style={styles.importText}>＋ 导入小说</Text>
        </Pressable>
      </View>

      {/* 条目更多操作菜单：删除 / 自动精校 / AI精校；后两项暂未实现，点击只关闭 */}
      <BookMoreSheet
        book={moreBook}
        onClose={() => setMoreBook(null)}
        onDelete={handleRequestDelete}
      />
    </View>
  );
}

/** 条目分隔线组件：模块级稳定引用，供 FlatList ItemSeparatorComponent 使用 */
function ListSeparator() {
  return <View style={styles.separator} />;
}

export default ShelfScreen;
