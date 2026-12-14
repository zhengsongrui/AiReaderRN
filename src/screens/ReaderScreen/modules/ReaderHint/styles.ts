/**
 * 阅读页 · 空态提示样式
 *
 * 只放空态区域的版式。
 */

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  // 空态容器：占满可用高度并居中
  hintArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  // 空态文案
  hint: {
    fontSize: 15,
    color: '#86909C',
    textAlign: 'center',
  },
  // 重试按钮
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 20,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#F2F3F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {
    fontSize: 15,
    color: '#1D2129',
  },
});
