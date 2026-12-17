/**
 * 阅读页 · 常显滚动条
 *
 * - 以覆盖层形式贴在容器右侧并占满全高，pointerEvents="none" 不拦截滑动与点击。
 * - 内容未溢出（内容高度不超过视口高度）时不渲染，短章节不会出现多余滑块。
 * - 滑块高度按视口高度与内容高度比例缩放，位置随滚动偏移线性映射。
 */

import { Animated, View } from 'react-native';

import type { ReaderScrollbarProps } from '../../types/scrollbar.types';
import { styles } from './styles';

/** 滑块最小高度：内容极长时仍保留可辨认的滑块 */
const MIN_THUMB_HEIGHT = 24;

/** 常显纵向滚动条：轨道 + 按滚动进度移动的滑块 */
function ReaderScrollbar({
  scrollY,
  contentHeight,
  viewportHeight,
}: ReaderScrollbarProps) {
  /** 可滚动的最大距离：内容高度超出视口的部分 */
  const maxScroll = contentHeight - viewportHeight;
  // 尚未测量到尺寸、视口无效或内容没有溢出：不显示滚动条
  if (viewportHeight <= 0 || maxScroll <= 0) {
    return null;
  }

  // 滑块高度：按视口高度占内容比例缩放，最低保留 MIN_THUMB_HEIGHT，最大不超过视口
  const thumbHeight = Math.min(
    viewportHeight,
    Math.max(
      MIN_THUMB_HEIGHT,
      (viewportHeight * viewportHeight) / contentHeight,
    ),
  );
  // 滑块最大可移动距离：视口高度减去滑块自身高度
  const maxTravel = Math.max(viewportHeight - thumbHeight, 0);
  // 滚动偏移映射为滑块位移，越界时夹取到轨道两端
  const translateY = scrollY.interpolate({
    inputRange: [0, maxScroll],
    outputRange: [0, maxTravel],
    extrapolate: 'clamp',
  });

  return (
    <View pointerEvents="none" style={styles.track}>
      <Animated.View
        style={[
          styles.thumb,
          { height: thumbHeight, transform: [{ translateY }] },
        ]}
      />
    </View>
  );
}

export default ReaderScrollbar;
