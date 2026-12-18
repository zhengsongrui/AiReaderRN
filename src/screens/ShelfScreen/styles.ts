/**
 * 书架页 · 静态样式
 *
 * - 从 ShelfScreen.tsx 拆出，仅承载 StyleSheet 定义与页面局部色彩常量。
 * - 安全区等运行期动态值仍由页面以行内样式叠加，不写入本文件。
 */

import { StyleSheet } from 'react-native';

/** 导入主按钮主色调（浅色页内作高亮主操作） */
const ACCENT_COLOR = '#2E6BE6';

/** 根背景浅灰，卡片行区分底色 */
const ROW_BACKGROUND = '#FFFFFF';

/** 书架页样式集合：标题栏、列表、空态与底部导入栏 */
export const styles = StyleSheet.create({
  // 页面容器：占满根容器可用区域
  screen: {
    flex: 1,
    backgroundColor: '#F2F3F5',
  },
  // 头部标题栏：左右留白，标题左对齐，设置入口靠右
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  // 标题样式：书架页顶栏视觉
  title: {
    fontSize: 22,
    fontWeight: '600',
    color: '#1F2329',
  },
  // 设置入口：用字形代替图片资源，避免新增图标依赖
  settingsIcon: {
    fontSize: 20,
    lineHeight: 24,
    color: '#4E5969',
  },
  // 列表容器：占满标题栏与导入栏之间区域
  list: {
    flex: 1,
  },
  // 列表内容：列表项不足一屏时仍占满高度，供空态内容垂直居中
  listContent: {
    flexGrow: 1,
    paddingBottom: 8,
  },
  // 条目间分隔线：浅色细分隔，界定卡片行边界
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E4E6EB',
    marginHorizontal: 16,
  },
  // 空态容器：占满列表可用高度，内容垂直居中
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  // 空态主文案
  emptyTitle: {
    fontSize: 16,
    color: '#5A6068',
  },
  // 空态引导副文案：提示用户通过底部按钮导入
  emptyHint: {
    marginTop: 8,
    fontSize: 13,
    color: '#9AA0A8',
  },
  // 底部导入栏：白底衬条，承载主按钮
  importBar: {
    backgroundColor: ROW_BACKGROUND,
    paddingTop: 10,
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E4E6EB',
  },
  // 导入按钮静态版式：主色圆角大按钮，横向铺满
  importButton: {
    height: 48,
    borderRadius: 24,
    backgroundColor: ACCENT_COLOR,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 导入按钮文案：白字略加粗
  importText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
