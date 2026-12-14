/**
 * 阅读页 · 顶栏样式
 *
 * 只放顶栏自身的版式，安全区留白由组件按运行期传入的 topInset 动态叠加。
 */

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  // 顶栏容器：返回 / 书名 / 计数三栏横排
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E6EB',
  },
  // 返回文本：固定宽度保持标题居中
  back: {
    width: 44,
    fontSize: 15,
    color: '#4E5969',
  },
  // 书名：占据剩余宽度，单行省略
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    color: '#1D2129',
    textAlign: 'center',
  },
  // 章节计数：靠右固定宽度
  counter: {
    width: 44,
    fontSize: 13,
    color: '#86909C',
    textAlign: 'right',
  },
  // 进度轨道
  progressTrack: {
    height: 2,
    backgroundColor: '#E5E6EB',
  },
  // 进度填充：宽度由组件按百分比动态给定
  progressFill: {
    height: 2,
    backgroundColor: '#4E5969',
  },
});
