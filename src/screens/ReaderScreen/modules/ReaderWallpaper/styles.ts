/**
 * 阅读页壁纸层 · 静态样式
 */

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  // 壁纸层：铺满全屏并裁剪超出部分，避免组合绘制到屏幕外
  layer: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
});
