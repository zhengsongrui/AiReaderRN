/**
 * 书架条目卡片行
 *
 * - 版式：左侧封面占位块 + 中间（书名 / 大小）+ 右侧"···"按钮，对齐 UI 文档书架布局。
 * - 数据来源：只渲染传入的一条条目数据；解析状态通过订阅 Hook 读取。
 * - 交互：点击整行进入阅读页，点击"···"进入更多操作；两者都只向上抛事件，
 *   跳转与弹窗由书架页负责，本组件不依赖路由。
 * - 精校态：行内展示本机精校百分比与进度条，并提供"取消"入口（取消逻辑由书架页负责）。
 */

import {
  Pressable,
  Text,
  View,
  type DimensionValue,
} from 'react-native';

import { useBookParseState } from '../../../../hooks/useBookParseState';
import type { ShelfBookRowProps } from '../../types/shelfBooks.types';
import { styles } from './styles';

/** 卡片行：订阅解析状态，第二行显示精校进度、解析进度、失败或文件大小 */
function ShelfBookRow({
  book,
  onPress,
  onPressMore,
  polishing = false,
  polishProgress = 0,
  onCancelPolish,
}: ShelfBookRowProps) {
  // 只订阅本条目的解析状态，不影响其它行
  const parseState = useBookParseState(book.id);
  const parsing = parseState.status === 'parsing';
  const failed = parseState.status === 'error';
  // 进度由状态仓库保证落在 0-1，直接换算成整数百分比，与阅读页口径一致
  const percent = Math.round(parseState.progress * 100);
  // 本机精校进度：只用于精校中的行内提示
  const polishPercent = Math.round(polishProgress * 100);

  return (
    // 整行可点：进入阅读页；内部"···"按钮独立响应，不会连带触发行点击
    <Pressable
      style={styles.row}
      onPress={() => onPress(book)}
      accessibilityRole="button"
      accessibilityLabel={`打开《${book.name}》`}
    >
      {/* 左侧封面占位块：浅色圆角方块，内置书名首字作视觉占位 */}
      <View style={styles.cover}>
        <Text style={styles.coverText}>{book.name.charAt(0)}</Text>
      </View>

      {/* 中部文本区：书名（主）在上，精校 / 解析状态或大小（辅）在下 */}
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {book.name}
        </Text>
        {polishing ? (
          <>
            {/* 精校中：百分比 + 取消入口，进度由分片调度回传 */}
            <View style={styles.polishRow}>
              <Text style={styles.size}>本机精校中 {polishPercent}%</Text>
              <Pressable
                hitSlop={8}
                onPress={onCancelPolish}
                accessibilityRole="button"
                accessibilityLabel="取消本机精校"
              >
                <Text style={styles.cancelText}>取消</Text>
              </Pressable>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${polishPercent}%` as DimensionValue },
                ]}
              />
            </View>
          </>
        ) : parsing ? (
          <>
            <Text style={styles.size}>解析中 {percent}%</Text>
            {/* 细进度条：宽度随整数百分比推进 */}
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${percent}%` as DimensionValue },
                ]}
              />
            </View>
          </>
        ) : (
          <Text style={styles.size}>
            {failed ? '解析失败' : book.sizeText}
          </Text>
        )}
      </View>

      {/* 右侧"···"按钮：点击交由书架页弹出更多操作菜单（本机精校 / 删除） */}
      <Pressable
        style={styles.moreButton}
        hitSlop={8}
        onPress={() => onPressMore(book)}
        accessibilityRole="button"
        accessibilityLabel={`${book.name} 更多操作`}
      >
        <Text style={styles.more}>···</Text>
      </Pressable>
    </Pressable>
  );
}

export default ShelfBookRow;
