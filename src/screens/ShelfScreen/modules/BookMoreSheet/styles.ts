/**
 * 书架条目更多操作菜单 · 静态样式
 *
 * - 从 BookMoreSheet.tsx 拆出，仅承载 StyleSheet 定义，不含组件逻辑。
 * - 底部安全区留白由组件按运行期 insets 内联叠加，不写入本文件。
 */

import { StyleSheet } from 'react-native';

/** 菜单样式集合：遮罩、底部卡片、操作项与危险项配色 */
export const styles = StyleSheet.create({
  // 全屏容器：内容贴底排列，卡片上方即为遮罩区域
  container: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  // 遮罩：绝对铺满全屏，半透明黑，点击关闭菜单
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  // 底部卡片：白底，顶部两角圆角，与屏幕两侧贴合
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  // 书名标题：小号灰字居中，仅作上下文提示
  title: {
    fontSize: 13,
    color: '#8A9099',
    textAlign: 'center',
    marginBottom: 4,
  },
  // 操作项：等高空行，项与项之间用发丝分隔线划分
  item: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E4E6EB',
  },
  // 操作项文案：常规深色，删除项在此基础上叠加红色
  itemText: {
    fontSize: 16,
    color: '#1F2329',
  },
  // 删除项文案：危险操作红色
  dangerText: {
    color: '#D93025',
  },
  // 取消项：浅底圆角，与上方操作项拉开视觉层级
  cancelItem: {
    borderTopWidth: 0,
    marginTop: 8,
    borderRadius: 12,
    backgroundColor: '#F7F8FA',
  },
});
