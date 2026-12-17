/**
 * 正文区样式
 *
 * - 正文容器、列表与列表内空态；上下留白由组件按浮层栏高动态传入。
 * - 章节标题行高与 readerScrollMetrics 估算保持一致。
 */

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  // 正文容器：始终铺满全屏，顶栏与翻章栏以浮层覆盖，隐藏时不重排正文
  body: {
    flex: 1,
  },
  // 正文列表：撑满全屏容器，滚动由 FlatList 自身处理
  bodyList: {
    flex: 1,
  },
  // 正文内容：只固定左右内边距；上下留白由组件按浮层栏高动态预留
  bodyContent: {
    paddingHorizontal: 20,
  },
  // 章节标题：行高与 readerScrollMetrics 估算保持一致
  chapterTitle: {
    fontSize: 18,
    lineHeight: 24,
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
