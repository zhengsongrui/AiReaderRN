/**
 * 阅读页 · 左侧抽屉（目录 / 书签）
 *
 * - 载体：RN 内置 Modal 并关闭内置动画，遮罩点击、Android 返回键都能关闭，无需引入额外依赖。
 * - 显隐：面板从左侧滑入 / 向左滑出，遮罩同步淡入淡出；滑出结束才卸载列表。
 * - 结构：左侧面板 + 顶部两个 tab；具体列表分别由 CatalogTab / BookmarksTab 两个子组件承载。
 * - 职责：只负责抽屉骨架、tab 切换与动画，不读进度、不判断恢复语义。
 */

import { useCallback, useEffect, useState } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSlideVisibility } from '../../hooks/useSlideVisibility';
import type {
  DrawerTabButtonProps,
  DrawerTabKey,
  ReaderDrawerProps,
} from '../../types/readerDrawer.types';
import BookmarksTab from './BookmarksTab';
import CatalogTab from './CatalogTab';
import { styles } from './styles';

/** 面板宽度占屏宽比例：与 styles.panel 的 width 保持一致 */
const PANEL_WIDTH_RATIO = 0.82;
/** 面板宽度上限：与 styles.panel 的 maxWidth 保持一致 */
const PANEL_MAX_WIDTH = 360;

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

/** 左侧抽屉：目录 / 书签 tab 骨架与滑入动画 */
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
  // 屏幕宽度：用于按面板实际宽度计算左滑出距离
  const { width: windowWidth } = useWindowDimensions();
  // 面板宽度：与 styles.panel 的 82% 屏宽 / 最大 360 保持一致
  const panelWidth = Math.min(windowWidth * PANEL_WIDTH_RATIO, PANEL_MAX_WIDTH);
  // 当前 tab；每次重新打开都回到“目录”
  const [tab, setTab] = useState<DrawerTabKey>('catalog');
  // Modal 是否挂载：关闭后保留到滑出动画结束，保证面板能完整移出
  const [rendered, setRendered] = useState(visible);

  // 滑出结束：卸载子树并重置到目录 tab，下次打开列表重新挂载、initialScrollIndex 重新生效
  const handleHidden = useCallback(() => {
    setRendered(false);
    setTab('catalog');
  }, []);

  // 打开时先挂载 Modal，让滑入动画从已挂载的面板开始
  useEffect(() => {
    if (visible) {
      setRendered(true);
    }
  }, [visible]);

  // 显隐进度：0 完全移出左侧，1 完全展开；滑出结束后由 handleHidden 卸载
  const slide = useSlideVisibility(visible && rendered, handleHidden);

  // 完全关闭后整棵子树不渲染：下次打开列表重新挂载，initialScrollIndex 会重新生效
  if (!rendered) {
    return null;
  }

  return (
    <Modal
      visible={rendered}
      transparent
      // 面板滑入滑出由内部 Animated 控制，Modal 不再使用内置动画
      animationType="none"
      // Android 返回键关闭，与点击遮罩保持同一行为
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {/* 滑出阶段禁用触摸，避免动画进行中重复点击关闭或误触目录项 */}
      <View pointerEvents={visible ? 'auto' : 'none'} style={styles.root}>
        {/* 遮罩铺满全屏，随面板显隐同步淡入淡出；点击关闭 */}
        <Animated.View style={[styles.backdrop, { opacity: slide }]}>
          <Pressable
            style={styles.backdropPress}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="关闭目录"
          />
        </Animated.View>

        {/* 左侧面板：顶部避让状态栏，右侧圆角与阴影区分层级；关闭时向左滑出 */}
        <Animated.View
          style={[
            styles.panel,
            {
              paddingTop: insets.top,
              // 进度 0 时整块面板移出屏幕左沿
              transform: [
                {
                  translateX: slide.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-panelWidth, 0],
                  }),
                },
              ],
            },
          ]}
        >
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
            <CatalogTab
              chapters={chapters}
              currentIndex={currentIndex}
              building={building}
              percent={percent}
              bottomInset={insets.bottom}
              onSelectChapter={onSelectChapter}
            />
          ) : (
            <BookmarksTab
              bookmarks={bookmarks}
              bookmarksReady={bookmarksReady}
              bottomInset={insets.bottom}
              onSelectBookmark={onSelectBookmark}
              onRemoveBookmark={onRemoveBookmark}
            />
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

export default ReaderDrawer;
