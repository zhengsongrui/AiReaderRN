/**
 * 阅读页样式
 *
 * 只放阅读页自身仍直接使用的版式：页面容器、正文列表与列表内空态。
 * 顶栏 / 翻章栏 / 空态提示的样式已随各自 module 拆分。
 */

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  chapterTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1D2129',
    marginBottom: 12,
  },
  // 列表内加载指示器
  loading: {
    marginTop: 24,
  },
  // 列表内失败提示
  hint: {
    fontSize: 15,
    color: '#86909C',
    textAlign: 'center',
  },
});
