/**
 * 阅读页 · 常显滚动条样式
 *
 * - 轨道与滑块都使用半透明灰，浅色纸底与深色背景都能看清。
 * - 轨道贴齐容器最右侧并占满全高，覆盖层不参与布局。
 * - 轨道与滑块统一为 2px 细条，目录抽屉与阅读页正文共用。
 */

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  // 轨道：绝对定位铺满父容器全高并贴齐右侧；
  // zIndex 3 高于顶栏 / 翻章栏浮层的 zIndex 2，滚动条压在浮层之上
  track: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: 2,
    borderRadius: 1,
    backgroundColor: 'rgba(134, 144, 156, 0.18)',
    zIndex: 3,
  },
  // 滑块：宽度与轨道一致（2px 细条），高度与位移由组件按内容比例动态计算
  thumb: {
    width: 2,
    borderRadius: 1,
    backgroundColor: 'rgba(78, 89, 105, 0.55)',
  },
});
