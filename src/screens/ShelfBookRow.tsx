/**
 * 书架条目卡片行（V02 · 书架静态 UI）
 *
 * - 版式：左侧封面占位块 + 中间（书名 / 大小）+ 右侧"···"占位，对齐 UI 文档书架布局。
 * - 纯静态：仅渲染传入的一条条目数据，无任何点击 / 交互 / 状态（交互属 V03 起）。
 * - 演进边界：V03 直插真实登记数据时，本行组件保持"输入一条 → 渲染一行"不变。
 */

import { StyleSheet, Text, View } from 'react-native';

/** 一条书架条目渲染所需的最小字段（V02 静态演示用，语义与 V03 登记条目衔接） */
export type ShelfBook = {
  /** 条目唯一标识：虚拟列表 key 用（演示数据自行保证唯一） */
  id: string;
  /** 书名 */
  name: string;
  /** 大小（展示用文本，如 "2.3 MB"） */
  sizeText: string;
};

/** 卡片行：接收一条条目，静态渲染"封面块 + 书名/大小 + ···" */
function ShelfBookRow({ book }: { book: ShelfBook }) {
  return (
    <View style={styles.row}>
      {/* 左侧封面占位块：浅色圆角方块，内置书名首字作视觉占位 */}
      <View style={styles.cover}>
        <Text style={styles.coverText}>{book.name.charAt(0)}</Text>
      </View>

      {/* 中部文本区：书名（主）在上、大小（辅）在下 */}
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {book.name}
        </Text>
        <Text style={styles.size}>{book.sizeText}</Text>
      </View>

      {/* 右侧"···"占位：视觉定版用，点击/长按菜单属后续版本，本版不绑定 */}
      <Text style={styles.more}>···</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // 卡片行：横排布局，条目间视觉留白由列表分隔配置控制
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  // 封面占位块：固定正方形浅色底、圆角
  cover: {
    width: 52,
    height: 68,
    borderRadius: 6,
    backgroundColor: '#D8E3EF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  // 封面占位首字：深色字号适中，仅为视觉示意非封面图
  coverText: {
    fontSize: 22,
    fontWeight: '600',
    color: '#3B5B7A',
  },
  // 中部文本区：占满标题与大小两行，右侧留给"···"
  info: {
    flex: 1,
    justifyContent: 'center',
  },
  // 书名：偏大深色单行，超长省略
  name: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1F2329',
  },
  // 大小：偏小灰色辅助信息
  size: {
    marginTop: 4,
    fontSize: 12,
    color: '#8A9099',
  },
  // 右侧"···"：占位定版用，深灰
  more: {
    fontSize: 18,
    color: '#5A6068',
    paddingLeft: 8,
  },
});

export default ShelfBookRow;
