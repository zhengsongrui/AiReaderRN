/**
 * 系统设置页 · 静态样式
 *
 * - 顶栏与 tab 栏白底，内容区浅灰底；安全区由组件按运行期 insets 叠加。
 */

import { StyleSheet } from 'react-native';

import { BRAND_COLORS } from '../../theme/colors';

export const styles = StyleSheet.create({
  // 页面根容器：浅灰底，与书架页一致
  screen: {
    flex: 1,
    backgroundColor: '#F2F3F5',
  },
  // 顶栏：返回 / 标题 / 右侧占位三栏横排
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
    backgroundColor: '#FFFFFF',
  },
  // 返回文本：固定宽度，保证标题居中
  back: {
    width: 44,
    fontSize: 15,
    color: '#4E5969',
  },
  // 标题：占满剩余宽度居中，单行省略
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    color: '#1D2129',
    textAlign: 'center',
  },
  // 右侧对称占位：与左侧返回等宽
  headerSpacer: {
    width: 44,
  },
  // tab 栏：白底横向排列，底部发丝分隔线
  tabs: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E6EB',
  },
  // tab 项：底部留透明细边，激活时换成主题绿指示条
  tab: {
    paddingVertical: 10,
    marginRight: 24,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: BRAND_COLORS.PRIMARY,
  },
  tabText: {
    fontSize: 15,
    color: '#4E5969',
  },
  tabTextActive: {
    color: BRAND_COLORS.PRIMARY_TEXT,
    fontWeight: '600',
  },
  // tab 内容区：占满剩余高度
  content: {
    flex: 1,
  },
});
