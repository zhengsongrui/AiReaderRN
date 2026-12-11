/**
 * 阅读页 · 正文段落样式
 *
 * 只负责单段正文的版式；外层内边距仍由阅读页的 bodyContent 控制。
 */

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  paragraph: {
    fontSize: 17,
    lineHeight: 28,
    color: '#1D2129',
    // 段间距：句内行距由 lineHeight 控制，段与段之间留出呼吸感
    marginBottom: 12,
  },
});
