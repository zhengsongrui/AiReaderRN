/**
 * 阅读页 · 左侧抽屉（目录 / 书签）
 *
 * - 载体：RN 内置 Modal，遮罩点击、Android 返回键都能关闭，无需引入额外依赖。
 * - 结构：左侧面板 + 顶部两个 tab；目录为虚拟化章节列表，书签本轮只做空态。
 * - 职责：只展示数据并向上抛“关闭 / 点击章节”，不读进度、不判断章首或恢复语义。
 */

import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  Text,
  View,
  type FlatListInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ParsedChapterSpan } from '../../../../types/book';
import { styles } from './styles';

/** 章节行固定高度：与 styles.row 的 height 保持一致，供 getItemLayout 使用 */
const CHAPTER_ROW_HEIGHT = 52;

/** 抽屉内的两个 tab */
type TabKey = 'catalog' | 'bookmarks';

/** 抽屉属性 */
type Props = {
  /** 是否显示 */
  visible: boolean;
  /** 已封章的章节列表；解析中时可能继续增长 */
  chapters: ParsedChapterSpan[];
  /** 当前正在阅读的章下标，用于高亮与打开时定位 */
  currentIndex: number;
  /** 目录是否仍在建立 */
  building: boolean;
  /** 建立进度（0-100），仅 building 时有意义 */
  percent: number;
  /** 关闭抽屉 */
  onClose: () => void;
  /** 点击某一章：只抛下标，由阅读页统一跳章 */
  onSelectChapter: (index: number) => void;
};

/** tab 按钮：激活时加粗并显示底部指示条 */
function TabButton({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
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
  onClose,
  onSelectChapter,
}: Props) {
  // 顶部/底部安全区：面板自身贴边，内容按安全区内缩
  const insets = useSafeAreaInsets();
  // 当前 tab；每次重新打开都回到“目录”
  const [tab, setTab] = useState<TabKey>('catalog');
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
            // 书签本轮不实现：只给空态，不建立任何存储与交互
            <View style={[styles.empty, { paddingBottom: insets.bottom }]}>
              <Text style={styles.emptyText}>暂无书签</Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

export default ReaderDrawer;
