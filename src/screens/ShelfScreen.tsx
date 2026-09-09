/**
 * 书架页（V02 · 书架静态 UI）
 *
 * - 版式：标题栏 + 书籍列表（虚拟化容器承载条目卡片）+ 底部固定"导入"主按钮。
 * - 纯静态：仅用静态演示数据渲染，无任何点击 / 交互 / 状态 / 副作用（交互属 V03 起）。
 * - 两态预览：顶部常量 PREVIEW_EMPTY_STATE 控制渲染"空态"或"有书态"演示；交付保留有书态。
 * - 演进边界：V03 将演示数据源替换为真实登记数据，列表结构与行组件无需改动。
 */

import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ShelfBookRow, { type ShelfBook } from './ShelfBookRow';

/** 有书态演示数据：静态条目若干，用于定型卡片列表版式（交付保留本态） */
const DEMO_BOOKS: readonly ShelfBook[] = [
  { id: 'demo-1', name: '平凡的世界', sizeText: '2.4 MB' },
  { id: 'demo-2', name: '三体', sizeText: '1.1 MB' },
  { id: 'demo-3', name: '活着', sizeText: '820 KB' },
  { id: 'demo-4', name: '围城', sizeText: '640 KB' },
  { id: 'demo-5', name: '百年孤独', sizeText: '1.6 MB' },
];

/** 空态演示数据：空数组，用于预览"空书架引导"布局 */
const DEMO_BOOKS_EMPTY: readonly ShelfBook[] = [];

/**
 * 演示态开关（开发期数据切换）：
 * - true  → 渲染"空态"布局（书架空空如也 + 去导入引导）。
 * - false → 渲染"有书态"布局（静态条目卡片列表）。交付保留 false。
 * V03 起此开关将被真实登记数据取代，列表结构不动。
 */
const PREVIEW_EMPTY_STATE = false;

/** 导入主按钮主色调（浅色页内作高亮主操作） */
const ACCENT_COLOR = '#2E6BE6';

/** 根背景浅灰，卡片行区分底色 */
const ROW_BACKGROUND = '#FFFFFF';

function ShelfScreen() {
  // 安全区插值：头部顶部避让状态栏 / 刘海；底部按钮避让底部手势区
  const insets = useSafeAreaInsets();

  // 当前渲染数据源：按演示态开关在两套演示数据间切换
  const books: readonly ShelfBook[] = PREVIEW_EMPTY_STATE
    ? DEMO_BOOKS_EMPTY
    : DEMO_BOOKS;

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
        data={books}
        keyExtractor={book => book.id}
        renderItem={({ item }) => <ShelfBookRow book={item} />}
        // 分隔线组件以模块级稳定引用传入，避免每次渲染重建组件类型
        ItemSeparatorComponent={ListSeparator}
        // 空态：data 为空数组时展示引导（提示去导入）
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>书架空空如也</Text>
            <Text style={styles.emptyHint}>点击下方按钮导入你的第一本小说</Text>
          </View>
        }
      />

      {/* 底部固定"导入"主按钮：仅静态版式，点击逻辑 V03 接入 */}
      <View style={[styles.importBar, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.importButton}>
          <Text style={styles.importText}>＋ 导入小说</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // 页面容器：占满根容器可用区域
  screen: {
    flex: 1,
    backgroundColor: '#F2F3F5',
  },
  // 头部标题栏：左右留白，标题左对齐
  header: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  // 标题样式：书架页顶栏视觉
  title: {
    fontSize: 22,
    fontWeight: '600',
    color: '#1F2329',
  },
  // 列表容器：占满标题栏与导入栏之间区域
  list: {
    flex: 1,
  },
  // 列表内容：列表项不足一屏时仍占满高度，供空态内容垂直居中
  listContent: {
    flexGrow: 1,
    paddingBottom: 8,
  },
  // 条目间分隔线：浅色细分隔，界定卡片行边界
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E4E6EB',
    marginHorizontal: 16,
  },
  // 空态容器：占满列表可用高度，内容垂直居中
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  // 空态主文案
  emptyTitle: {
    fontSize: 16,
    color: '#5A6068',
  },
  // 空态引导副文案：提示用户通过底部按钮导入
  emptyHint: {
    marginTop: 8,
    fontSize: 13,
    color: '#9AA0A8',
  },
  // 底部导入栏：白底衬条，承载主按钮
  importBar: {
    backgroundColor: ROW_BACKGROUND,
    paddingTop: 10,
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E4E6EB',
  },
  // 导入按钮静态版式：主色圆角大按钮，横向铺满
  importButton: {
    height: 48,
    borderRadius: 24,
    backgroundColor: ACCENT_COLOR,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 导入按钮文案：白字略加粗
  importText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});

/** 条目分隔线组件：模块级稳定引用，供 FlatList ItemSeparatorComponent 使用 */
function ListSeparator() {
  return <View style={styles.separator} />;
}

export default ShelfScreen;
