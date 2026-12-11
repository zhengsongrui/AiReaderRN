/**
 * 底部操作栏样式
 *
 * - 浮层位置由父组件动态给 bottom，这里只定义尺寸与视觉。
 * - 颜色沿用阅读页现有中性色，避免与正文争抢注意力。
 */

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  // 浮层容器：左右留白，bottom 由阅读页按翻章栏高度计算
  wrap: {
    position: 'absolute',
    left: 16,
    right: 16,
  },
  // 白色长条：当前只有一个入口，按“左起第一个”排布，后续追加入口无需改结构
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    paddingHorizontal: 8,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E5E6EB',
    // 阴影用于和底部翻章栏区分层级
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  // 单个入口按钮：只占自身宽度，保持“第一个”位置语义
  item: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 10,
    justifyContent: 'center',
  },
  itemText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#1D2129',
  },
});
