/**
 * 阅读页 · 左侧抽屉（目录 / 书签）
 *
 * - 载体：RN 内置 Modal，遮罩点击、Android 返回键都能关闭，无需引入额外依赖。
 * - 结构：左侧面板 + 顶部两个 tab；目录为章节列表，书签为本书书签列表。
 * - 职责：只展示数据并向上抛“关闭 / 点击章节 / 点击或删除书签”，不读进度、不判断恢复语义。
 */

import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  Text,
  View,
  type FlatListInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { BookmarkRecord } from '../../../../types/bookmark.types';
import type {
  DrawerTabButtonProps,
  DrawerTabKey,
  ReaderDrawerProps,
} from '../../types/catalog.types';
import { styles } from './styles';

/** 章节行固定高度：与 styles.row 的 height 保持一致，供 getItemLayout 使用 */
const CHAPTER_ROW_HEIGHT = 44;

/** tab 按钮：激活时加粗并显示底部指示条 */
function TabButton({ label, active, onPress }: DrawerTabButtonProps) {
  return (
    <Pressable style={styles.tab} onPress={onPress} accessibilityRole="tab">
      <Text style={[styles.tabText, active && styles.tabTextActive]}>
        {label}
      </Text>
      {active ? <View style={styles.tabIndicator} /> : null}
    </Pressable>
  );
}

/** 左侧抽屉：目录列表 + 书签空态 */
function ReaderDrawer({
  visible,
  chapters,
  currentIndex,
  building,
  percent,
  bookmarks,
  bookmarksReady,
  onClose,
  onSelectChapter,
  onSelectBookmark,
  onRemoveBookmark,
}: ReaderDrawerProps) {
  // 顶部/底部安全区：面板自身贴边，内容按安全区内缩
  const insets = useSafeAreaInsets();
  // 当前 tab；每次重新打开都回到“目录”
  const [tab, setTab] = useState<DrawerTabKey>('catalog');
  // 目录列表引用：initialScrollIndex 失败时用于兜底滚动
  const listRef = useRef<FlatListInstance>(null);

  // 关闭时重置到目录 tab：下次打开的第一帧就是目录，不会先闪一下书签空态
  useEffect(() => {
    if (!visible) {
      setTab('catalog');
    }
  }, [visible]);

  // 关闭时整棵子树不渲染：下次打开列表重新挂载，initialScrollIndex 会重新生效
  if (!visible) {
    return null;
  }

  /** 打开时把当前章放在可视区偏上的位置，便于上下浏览 */
  const initialScrollIndex =
    chapters.length === 0
      ? undefined
      : Math.max(0, Math.min(currentIndex - 2, chapters.length - 1));

  /** 删除书签前二次确认：确认后才向上抛删除事件，避免误触 */
  const confirmRemoveBookmark = (bookmark: BookmarkRecord) => {
    Alert.alert('删除书签', bookmark.excerpt, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => onRemoveBookmark(bookmark),
      },
    ]);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      // Android 返回键关闭，与点击遮罩保持同一行为
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.root}>
        {/* 遮罩铺满全屏，点击关闭；面板在其之后渲染，不会被遮罩盖住点击区域 */}
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="关闭目录"
        />

        {/* 左侧面板：顶部避让状态栏，右侧圆角与阴影区分层级 */}
        <View style={[styles.panel, { paddingTop: insets.top }]}>
          <View style={styles.tabs}>
            <TabButton
              label="目录"
              active={tab === 'catalog'}
              onPress={() => setTab('catalog')}
            />
            <TabButton
              label="书签"
              active={tab === 'bookmarks'}
              onPress={() => setTab('bookmarks')}
            />
            {/* 显式关闭入口：遮罩与返回键之外的补充 */}
            <Pressable
              style={styles.close}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="关闭"
            >
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>

          {tab === 'catalog' ? (
            <View style={styles.content}>
              {chapters.length === 0 ? (
                <View style={styles.empty}>
                  <Text style={styles.emptyText}>
                    {building
                      ? `正在建立目录 ${percent}%`
                      : '暂无章节'}
                  </Text>
                </View>
              ) : (
                <FlatList
                  ref={listRef}
                  // 常显纵向滚动条：目录较长时也能看出可滚动范围
                  showsVerticalScrollIndicator
                  persistentScrollbar
                  data={chapters}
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
                        <Text
                          style={[styles.rowIndex, active && styles.rowTextActive]}
                        >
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
                  contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
                  ListFooterComponent={
                    building ? (
                      <Text style={styles.footerHint}>
                        目录建立中 {percent}%…
                      </Text>
                    ) : undefined
                  }
                />
              )}
            </View>
          ) : (
            <View style={styles.content}>
              {bookmarks.length === 0 ? (
                <View style={[styles.empty, { paddingBottom: insets.bottom }]}>
                  <Text style={styles.emptyText}>
                    {bookmarksReady ? '暂无书签' : '正在读取书签'}
                  </Text>
                </View>
              ) : (
                <FlatList
                  data={bookmarks}
                  // 章起点 + 句序号唯一确定一条书签
                  keyExtractor={item =>
                    `${item.chapterStart}:${item.sentenceIndex}`
                  }
                  renderItem={({ item }) => (
                    <View style={styles.bookmarkRow}>
                      <Pressable
                        style={styles.bookmarkInfo}
                        onPress={() => onSelectBookmark(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`跳转到${item.chapterTitle}的书签`}
                      >
                        <Text style={styles.bookmarkTitle} numberOfLines={1}>
                          {item.chapterTitle}
                        </Text>
                        <Text style={styles.bookmarkExcerpt} numberOfLines={1}>
                          {item.excerpt}
                        </Text>
                      </Pressable>
                      <Pressable
                        style={styles.bookmarkDelete}
                        onPress={() => confirmRemoveBookmark(item)}
                        accessibilityRole="button"
                        accessibilityLabel="删除书签"
                      >
                        <Text style={styles.bookmarkDeleteText}>删除</Text>
                      </Pressable>
                    </View>
                  )}
                  contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
                />
              )}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

export default ReaderDrawer;
