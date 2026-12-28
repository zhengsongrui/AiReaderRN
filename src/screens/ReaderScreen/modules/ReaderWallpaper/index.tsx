/**
 * 阅读页 · 壁纸背景层
 *
 * - 位于页面最底层（白底之上、半透明色罩与正文之下），pointerEvents="none" 不拦截触摸。
 * - 多张壁纸竖向排列成一条组合：每张宽度铺满屏幕、高度按原图宽高比换算。
 * - 滚动映射：正文滚动百分比 = scrollY / 可滚动距离；壁纸位移 = 百分比 × 组合可移动距离。
 *   正文触顶壁纸触顶、正文触底壁纸底边贴合视口底边；组合不高于视口时固定不动。
 * - 位移由 scrollY 插值得到，滚动过程不触发 React 重渲染。
 */

import { useMemo } from 'react';
import { Animated, Image, View } from 'react-native';

import { buildWallpaperStrip } from '../../../../services/reader/wallpaper/wallpaperRules';
import { getWallpaperUri } from '../../../../services/reader/wallpaper/wallpaperPaths';
import type { ReaderWallpaperProps } from '../../types/readerWallpaper.types';
import { styles } from './styles';

/** 阅读页壁纸层：已启用壁纸竖向组合 + 按正文滚动百分比的位移 */
function ReaderWallpaper({
  wallpapers,
  screenWidth,
  viewportHeight,
  contentHeight,
  scrollY,
}: ReaderWallpaperProps) {
  // 组合排布：壁纸列表或屏宽变化时重算
  const strip = useMemo(
    () => buildWallpaperStrip(wallpapers, screenWidth),
    [wallpapers, screenWidth],
  );

  // 正文可滚动距离：与滚动条同源，用估算高度避免虚拟化带来的高度抖动
  const maxScroll = Math.max(contentHeight - viewportHeight, 0);
  // 壁纸组合最大可位移距离：组合不高于视口时为 0，壁纸贴顶不动
  const translateLimit = Math.max(strip.totalHeight - viewportHeight, 0);

  // 位移插值：scrollY 从 0 到 maxScroll 时，位移从 0 到 -translateLimit；
  // extrapolate clamp 保证越界夹取到两端（正文触顶壁纸触顶、正文触底壁纸触底）
  const translateY = useMemo(
    () =>
      maxScroll > 0 && translateLimit > 0
        ? scrollY.interpolate({
            inputRange: [0, maxScroll],
            outputRange: [0, -translateLimit],
            extrapolate: 'clamp',
          })
        : null,
    [scrollY, maxScroll, translateLimit],
  );

  // 没有已启用壁纸或视口尚未测量（正文未挂载）：不渲染，避免以错误高度布局
  if (wallpapers.length === 0 || viewportHeight <= 0) {
    return null;
  }

  return (
    <View pointerEvents="none" style={styles.layer}>
      <Animated.View
        style={translateY ? { transform: [{ translateY }] } : undefined}
      >
        {strip.tiles.map(tile => (
          <Image
            key={tile.item.id}
            source={{ uri: getWallpaperUri(tile.item.fileName) }}
            style={{ width: screenWidth, height: tile.height }}
            resizeMode="cover"
            // 换章 / 切换壁纸时直接显示，避免淡入闪白
            fadeDuration={0}
          />
        ))}
      </Animated.View>
    </View>
  );
}

export default ReaderWallpaper;
