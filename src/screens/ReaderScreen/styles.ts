/**
 * 阅读页样式
 *
 * 只放阅读页自身仍直接使用的版式：页面容器与顶栏 / 翻章栏浮层。
 * 正文区样式随 ReaderBody、顶栏 / 翻章栏 / 空态提示样式随各自 module 拆分。
 */

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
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
