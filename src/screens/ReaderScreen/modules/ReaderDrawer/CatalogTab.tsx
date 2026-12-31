/**
 * 阅读页 · 左侧抽屉 · 目录 tab
 *
 * - 只展示已封章目录并向上抛“选择章节”，不持有当前章或跳章逻辑。
 * - 千章目录用固定行高 + initialScrollIndex 直接定位到当前章附近。
 * - 目录仍在建立时展示进度空态与列表底部提示。
 * - 常显滚动条由本组件内部绑定目录列表，避免滚动测量逻辑混入抽屉骨架。
 */

import { useRef } from 'react';
import {
  FlatList,
  Pressable,
  Text,
  View,
  type FlatListInstance,
} from 'react-native';

import { useReaderScrollbar } from '../../hooks/useReaderScrollbar';
import type { CatalogTabProps } from '../../types/readerDrawer.types';
import ReaderScrollbar from '../ReaderScrollbar';
import { styles } from './styles';

/** 章节行固定高度：与 styles.row 的 height 保持一致，供 getItemLayout 使用 */
const CHAPTER_ROW_HEIGHT = 44;
/** 列表底部留白：手势条已由抽屉底部 tab 栏避让，这里只留内容间距 */
const LIST_BOTTOM_PADDING = 24;

/** 目录 tab：目录空态 / 章节列表 / 常显滚动条 */
function CatalogTab({
  chapters,
  currentIndex,
  building,
  percent,
  onSelectChapter,
}: CatalogTabProps) {
  // 目录列表引用：initialScrollIndex 失败时用于兜底滚动
  const listRef = useRef<FlatListInstance>(null);
  // 目录常显滚动条：收集视口 / 内容高度与滚动偏移
  const scrollbar = useReaderScrollbar();

  /** 打开时把当前章放在可视区偏上的位置，便于上下浏览 */
  const initialScrollIndex =
    chapters.length === 0
      ? undefined
      : Math.max(0, Math.min(currentIndex - 2, chapters.length - 1));

  return (
    <View style={styles.content}>
      {chapters.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>
            {building ? `正在建立目录 ${percent}%` : '暂无章节'}
          </Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          // 关闭系统滚动指示器，统一由下方常显滚动条展示
          showsVerticalScrollIndicator={false}
          data={chapters}
          // 滚动条：记录视口 / 内容高度与滚动偏移
          onLayout={scrollbar.onLayout}
          onContentSizeChange={scrollbar.onContentSizeChange}
          onScroll={scrollbar.onScroll}
          scrollEventThrottle={16}
          // 章起点在全书内唯一，适合作为列表 key
          keyExtractor={item => String(item.start)}
          renderItem={({ item, index: chapterIndex }) => {
            const active = chapterIndex === currentIndex;
            return (
              <Pressable
                style={[styles.row, active && styles.rowActive]}
                onPress={() => onSelectChapter(chapterIndex)}
                accessibilityRole="button"
                accessibilityLabel={`第${chapterIndex + 1}章 ${item.title}`}
              >
                <Text style={[styles.rowIndex, active && styles.rowTextActive]}>
                  {chapterIndex + 1}
                </Text>
                <Text
                  style={[styles.rowTitle, active && styles.rowTextActive]}
                  numberOfLines={1}
                >
                  {item.title}
                </Text>
              </Pressable>
            );
          }}
          // 固定行高，让千章目录也能直接按偏移定位
          getItemLayout={(_, chapterIndex) => ({
            length: CHAPTER_ROW_HEIGHT,
            offset: CHAPTER_ROW_HEIGHT * chapterIndex,
            index: chapterIndex,
          })}
          initialScrollIndex={initialScrollIndex}
          initialNumToRender={20}
          // 目标行尚未测量时按固定行高兜底滚动
          onScrollToIndexFailed={info => {
            listRef.current?.scrollToOffset({
              offset: info.index * CHAPTER_ROW_HEIGHT,
              animated: false,
            });
          }}
          contentContainerStyle={{ paddingBottom: LIST_BOTTOM_PADDING }}
          ListFooterComponent={
            building ? (
              <Text style={styles.footerHint}>目录建立中 {percent}%…</Text>
            ) : undefined
          }
        />
      )}
      <ReaderScrollbar
        scrollY={scrollbar.scrollY}
        contentHeight={scrollbar.contentHeight}
        viewportHeight={scrollbar.viewportHeight}
      />
    </View>
  );
}

export default CatalogTab;
