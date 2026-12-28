/**
 * 阅读页样式
 *
 * 只放阅读页自身仍直接使用的版式：页面容器、背景色罩与顶栏 / 翻章栏浮层。
 * 正文区样式随 ReaderBody、顶栏 / 翻章栏 / 空态提示样式随各自 module 拆分。
 */

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  // 页面根容器：白底作为最底层，壁纸与半透明色罩依次叠加其上
  screen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  // 半透明背景色罩：位于壁纸之上、正文之下；白底 + 色罩与原先的实色混合结果一致
  scrim: {
    ...StyleSheet.absoluteFill,
  },
  // 顶栏浮层：贴住屏幕顶部，底色覆盖下方正文
  headerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 2,
  },
  // 翻章栏浮层：贴住屏幕底部，底色覆盖下方正文
  footerOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 2,
  },
});
