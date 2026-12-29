/**
 * 设置页 · 壁纸网格单个方块
 *
 * - 展示缩略图；已启用时叠加内边框与右下角打钩。
 * - 点击切换启用；长按进入拖动准备态（拖动位移与重排由父级网格统一处理）。
 * - 右上角删除按钮：点击后由父级弹二次确认再删除。
 */

import { Animated, Image, Pressable, Text, View } from 'react-native';

import { DeleteIcon } from '../../../../components/ActionIcon';
import { getWallpaperUri } from '../../../../services/reader/wallpaper/wallpaperPaths';
import type { WallpaperItem } from '../../../../types/wallpaper.types';
import { styles } from './styles';

/** 长按多久进入拖动准备态：过短容易误触，过长拖拽迟滞 */
const LONG_PRESS_MS = 300;

/** 单个壁纸方块属性 */
type WallpaperTileProps = {
  /** 壁纸条目 */
  item: WallpaperItem;
  /** 方块边长：按屏宽与列数现算 */
  size: number;
  /** 是否正在被拖动：拖起时浮起并跟手位移 */
  dragging: boolean;
  /** 拖动跟手位移：仅 dragging 时生效 */
  dragOffset: Animated.ValueXY;
  /** 点击：切换启用状态 */
  onPress: (item: WallpaperItem) => void;
  /** 右上角删除按钮点击：弹二次确认后删除 */
  onDelete: (item: WallpaperItem) => void;
  /** 按下 / 松手 / 长按：拖动准备态由父级网格维护 */
  onPressIn: () => void;
  onPressOut: () => void;
  onLongPress: () => void;
};

/** 单个壁纸方块：缩略图 + 启用标记 + 删除按钮 + 按压手势 */
function WallpaperTile({
  item,
  size,
  dragging,
  dragOffset,
  onPress,
  onDelete,
  onPressIn,
  onPressOut,
  onLongPress,
}: WallpaperTileProps) {
  return (
    <Animated.View
      style={[
        styles.tile,
        { width: size, height: size },
        dragging && styles.tileDragging,
        dragging && {
          transform: [
            { translateX: dragOffset.x },
            { translateY: dragOffset.y },
            { scale: 1.05 },
          ],
        },
      ]}
    >
      <Pressable
        style={styles.tileFace}
        onPress={() => onPress(item)}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        onLongPress={onLongPress}
        delayLongPress={LONG_PRESS_MS}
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
        {/* 右上角删除按钮：点击由父级弹二次确认，不会触发切换启用 */}
        <Pressable
          style={styles.deleteButton}
          hitSlop={6}
          onPress={() => onDelete(item)}
          accessibilityRole="button"
          accessibilityLabel="删除壁纸"
        >
          <DeleteIcon size={10} color="#FFFFFF" />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

export default WallpaperTile;
