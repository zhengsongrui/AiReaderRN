/**
 * 设置页 · 壁纸管理 tab
 *
 * - 上传：右上角「上传壁纸」走系统图片多选，导入后追加到列表末尾并默认不启用。
 * - 列表：3 列方块缩略图；点击切换启用，已启用显示内边框并在右下角打钩。
 * - 删除：长按缩略图弹二次确认，删除记录与私有目录文件。
 * - 只做展示与触发，数据读写都在 useWallpapers（壁纸公共状态）。
 */

import { useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { useWallpapers } from '../../../../hooks/useWallpapers';
import { getWallpaperUri } from '../../../../services/reader/wallpaper/wallpaperPaths';
import type { WallpaperItem } from '../../../../types/wallpaper.types';
import {
  GRID_COLUMNS,
  GRID_GAP,
  GRID_PADDING,
  styles,
} from './styles';

/** 壁纸管理 tab：上传、点击启用、长按删除 */
function WallpaperManagerTab() {
  // 屏宽：方块缩略图边长按列数现算，适配不同宽度
  const { width: windowWidth } = useWindowDimensions();
  const { items, loaded, addFromPicker, toggle, remove } = useWallpapers();
  /** 上传中：防止重复触发选图 */
  const [importing, setImporting] = useState(false);

  // 已启用张数：汇总行展示
  const enabledCount = items.filter(item => item.enabled).length;
  // 单个方块边长：屏宽减去左右外边距与列间间距后三等分，向下取整避免小数像素
  const tileSize = Math.floor(
    (windowWidth - GRID_PADDING * 2 - GRID_GAP * (GRID_COLUMNS - 1)) /
      GRID_COLUMNS,
  );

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

  /** 长按缩略图：二次确认后删除记录与文件 */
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
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      {/* 汇总行：张数统计 + 上传按钮 */}
      <View style={styles.summaryRow}>
        <Text style={styles.summaryText}>
          {`已上传 ${items.length} 张 · 已启用 ${enabledCount} 张`}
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
        // 网格：固定列数自动换行，方块边长按屏宽现算
        <View style={styles.grid}>
          {items.map(item => (
            <Pressable
              key={item.id}
              style={{ width: tileSize, height: tileSize }}
              onPress={() => handleToggle(item)}
              onLongPress={() => handleDelete(item)}
              accessibilityRole="button"
              accessibilityLabel={
                item.enabled ? '已启用壁纸，点击取消启用' : '壁纸，点击启用'
              }
              accessibilityState={{ selected: item.enabled }}
            >
              <Image
                source={{ uri: getWallpaperUri(item.fileName) }}
                style={styles.thumb}
                resizeMode="cover"
                // Android 按目标尺寸解码，避免多张大图以原图尺寸解码占满内存
                resizeMethod="resize"
              />
              {item.enabled ? (
                <>
                  {/* 内边框：绝对定位描边叠加在图上，不改变方块尺寸 */}
                  <View style={styles.selectedBorder} pointerEvents="none" />
                  {/* 右下角打钩 */}
                  <View style={styles.checkBadge} pointerEvents="none">
                    <Text style={styles.checkTick}>✓</Text>
                  </View>
                </>
              ) : null}
            </Pressable>
          ))}
        </View>
      )}

      {/* 操作说明 */}
      <Text style={styles.tip}>点击缩略图启用或取消启用，长按删除</Text>
    </ScrollView>
  );
}

export default WallpaperManagerTab;
