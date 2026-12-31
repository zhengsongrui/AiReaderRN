/**
 * 书架页
 *
 * - 数据源：应用私有目录 books/ 中的 TXT 文件（扫描与恢复由 useShelfBooks 负责）。
 * - 导入：复制成功后重新扫描目录。
 * - 跳转：点击条目通过路由进入阅读页，本页不持有阅读页任何状态。
 * - 本文件只做展示：列表、导入栏、更多操作菜单与删除确认。
 */

import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Alert, FlatList, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBookPolish } from './hooks/useBookPolish';
import { useShelfBooks } from './hooks/useShelfBooks';
import SettingIcon from '../../components/SettingIcon';
import type { RootStackParamList } from '../../navigation/types/navigation.types';
import { startBookParse } from '../../services/common/bookParseStore';
import type { ShelfBook } from '../../types/book.types';
import BookMoreSheet from './modules/BookMoreSheet';
import ShelfBookRow from './modules/ShelfBookRow';
import { styles } from './styles';

function ShelfScreen() {
  // 安全区插值：头部顶部避让状态栏 / 刘海；底部按钮避让底部手势区
  const insets = useSafeAreaInsets();
  // 路由导航对象：跳转阅读页与设置页
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  // 书架数据与导入 / 删除操作
  const { books, importing, importBook, removeBook, refreshBooks } =
    useShelfBooks();
  // 本机精校：独立 Hook 编排，分片执行并回传进度，生成新书后自动刷新书架
  const { polishingId, polishProgress, polishBook, cancelPolish } =
    useBookPolish(refreshBooks);

  // 当前打开更多操作菜单的书；null 表示菜单关闭
  const [moreBook, setMoreBook] = useState<ShelfBook | null>(null);

  // 点击条目：先启动后台解析，再跳转阅读页；解析中也能读到已封章的章节
  const handleOpen = (book: ShelfBook) => {
    startBookParse(book);
    navigation.navigate('Reader', { book });
  };

  // 点击"···"：只记录目标书并打开更多操作菜单，具体操作由菜单选择
  const handlePressMore = (book: ShelfBook) => {
    setMoreBook(book);
  };

  // 菜单里点"本机精校"：先关菜单，再交给精校 Hook 后台分片执行并另存新书
  const handlePressPolish = (book: ShelfBook) => {
    setMoreBook(null);
    polishBook(book);
  };

  // 菜单里点"AI精校"：先关菜单，再跳 AI 精校页并预选当前书
  const handlePressAiProofread = (book: ShelfBook) => {
    setMoreBook(null);
    navigation.navigate('AiProofread', { book });
  };

  // 菜单里点"删除"：在菜单之上弹确认框，确认或取消后再关闭菜单
  const handleRequestDelete = (book: ShelfBook) => {
    Alert.alert(book.name, undefined, [
      { text: '取消', style: 'cancel', onPress: () => setMoreBook(null) },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          setMoreBook(null);
          removeBook(book);
        },
      },
    ]);
  };

  return (
    <View style={styles.screen}>
      {/* 头部标题栏：左侧标题 + 右侧设置入口；paddingTop 避让状态栏 / 刘海 */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Text style={styles.title}>书架</Text>
        <Pressable
          hitSlop={8}
          onPress={() => navigation.navigate('Settings')}
          accessibilityRole="button"
          accessibilityLabel="设置"
        >
          {/* 设置图标：使用设计提供的 settings.svg，fill 跟随界面灰蓝文字色 */}
          <SettingIcon size={22} />
        </Pressable>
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
            polishing={polishingId === item.id}
            polishProgress={polishProgress}
            onPress={handleOpen}
            onPressMore={handlePressMore}
            onCancelPolish={cancelPolish}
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
        <Pressable
          style={styles.importButton}
          onPress={importBook}
          disabled={importing}
        >
          <Text style={styles.importText}>
            {importing ? '导入中…' : '＋ 导入小说'}
          </Text>
        </Pressable>
      </View>

      {/* 条目更多操作菜单：本机精校 / AI精校 / 删除 */}
      <BookMoreSheet
        book={moreBook}
        onClose={() => setMoreBook(null)}
        onDelete={handleRequestDelete}
        onPolish={handlePressPolish}
        onAiProofread={handlePressAiProofread}
      />
    </View>
  );
}

/** 条目分隔线组件：模块级稳定引用，供 FlatList ItemSeparatorComponent 使用 */
function ListSeparator() {
  return <View style={styles.separator} />;
}

export default ShelfScreen;
