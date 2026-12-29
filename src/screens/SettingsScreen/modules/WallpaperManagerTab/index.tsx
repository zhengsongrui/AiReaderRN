/**
 * 设置页 · 壁纸管理 tab
 *
 * - 上传：右上角「上传壁纸」走系统图片多选，导入后追加到列表末尾并默认不启用。
 * - 列表：3 列方块缩略图；点击切换启用（已启用显示内边框与右下角打钩）。
 * - 排序：长按方块拖动，跨过一格即交换位置，松手按新的整表顺序落库。
 * - 删除：点方块右上角删除按钮，二次确认后删除记录与私有目录文件。
 * - 只做布局与触发，数据读写都在 useWallpapers，拖拽状态机在 useWallpaperGridSort。
 */

import { useCallback, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { useWallpapers } from '../../../../hooks/useWallpapers';
import type { WallpaperItem } from '../../../../types/wallpaper.types';
import WallpaperTile from './WallpaperTile';
import { useWallpaperGridSort } from './useWallpaperGridSort';
import { GRID_COLUMNS, GRID_GAP, GRID_PADDING, styles } from './styles';

/** 壁纸管理 tab：上传、长按拖动排序、点击启用、按钮删除 */
function WallpaperManagerTab() {
  // 屏宽：方块缩略图边长按列数现算，适配不同宽度
  const { width: windowWidth } = useWindowDimensions();
  const { items, enabledItems, loaded, addFromPicker, toggle, remove, reorder } =
    useWallpapers();
  /** 上传中：防止重复触发选图 */
  const [importing, setImporting] = useState(false);

  // 单个方块边长：屏宽减去左右外边距与列间间距后三等分，向下取整避免小数像素
  const tileSize = Math.floor(
    (windowWidth - GRID_PADDING * 2 - GRID_GAP * (GRID_COLUMNS - 1)) /
      GRID_COLUMNS,
  );

  /** 拖动松手：保存新的整表顺序，写库失败提示并保持原顺序 */
  const handleReorder = useCallback(
    (orderedIds: number[]) => {
      reorder(orderedIds).catch(() =>
        Alert.alert('保存顺序失败', '请稍后重试'),
      );
    },
    [reorder],
  );

  const {
    order,
    draggingId,
    dragOffset,
    panHandlers,
    scrollEnabled,
    pressIn,
    pressOut,
    armDrag,
  } = useWallpaperGridSort({
    items,
    columns: GRID_COLUMNS,
    step: tileSize + GRID_GAP,
    onReorder: handleReorder,
  });

  /** 上传壁纸：选图并导入；取消不提示，部分失败给出提示 */
  const handleUpload = () => {
    if (importing) {
      return;
    }
    setImporting(true);
    addFromPicker()
      .then(result => {
        if (result && result.failed > 0) {
          Alert.alert(
            '部分壁纸导入失败',
            `成功 ${result.imported} 张，失败 ${result.failed} 张`,
          );
        }
      })
      .catch(() => Alert.alert('上传失败', '请稍后重试'))
      .finally(() => setImporting(false));
  };

  /** 点击缩略图：切换启用状态 */
  const handleToggle = (item: WallpaperItem) => {
    toggle(item.id).catch(() => Alert.alert('操作失败', '请稍后重试'));
  };

  /** 删除壁纸：二次确认后删除记录与私有目录文件 */
  const handleDelete = (item: WallpaperItem) => {
    Alert.alert('删除壁纸', '确定删除这张壁纸吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          remove(item.id).catch(() => Alert.alert('删除失败', '请稍后重试'));
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      // 长按准备与拖拽期间禁用滚动，避免纵向滚动抢走手势
      scrollEnabled={scrollEnabled}
    >
      {/* 汇总行：张数统计 + 上传按钮 */}
      <View style={styles.summaryRow}>
        <Text style={styles.summaryText}>
          {`已上传 ${items.length} 张 · 已启用 ${enabledItems.length} 张`}
        </Text>
        <Pressable
          hitSlop={6}
          onPress={handleUpload}
          disabled={importing}
          accessibilityRole="button"
          accessibilityLabel="上传壁纸"
        >
          <Text style={[styles.upload, importing && styles.uploadDisabled]}>
            {importing ? '上传中…' : '上传壁纸'}
          </Text>
        </Pressable>
      </View>

      {!loaded ? (
        <Text style={styles.hint}>加载中…</Text>
      ) : items.length === 0 ? (
        <Text style={styles.hint}>还没有壁纸，点击右上角「上传壁纸」添加</Text>
      ) : (
        // 网格：固定列数自动换行；网格容器承载长按后的拖动接管
        <View style={styles.grid} {...panHandlers}>
          {order.map(item => (
            <WallpaperTile
              key={item.id}
              item={item}
              size={tileSize}
              dragging={item.id === draggingId}
              dragOffset={dragOffset}
              onPress={handleToggle}
              onDelete={handleDelete}
              onPressIn={() => pressIn(item.id)}
              onPressOut={pressOut}
              onLongPress={() => armDrag(item.id)}
            />
          ))}
        </View>
      )}

      {/* 操作说明 */}
      <Text style={styles.tip}>
        点击缩略图启用或取消启用，长按拖动调整顺序，点右上角可删除
      </Text>
    </ScrollView>
  );
}

export default WallpaperManagerTab;
