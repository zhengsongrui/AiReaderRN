/**
 * 听书设置底部栏 · 静态样式
 *
 * - 结构与阅读设置弹窗一致：遮罩铺满 + 底部卡片贴底。
 * - 底部安全区留白由组件按运行期 insets 叠加。
 */

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  // 全屏容器：卡片贴底，上方为遮罩区域
  container: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  // 遮罩：绝对铺满全屏，点击继续阅读
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  // 底部卡片：顶部两角圆角，与屏幕两侧贴合
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  // 标题：与阅读设置标题同字号字重
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1D2129',
    paddingVertical: 8,
  },
  // 停止按钮：整行浅灰底，红色文字表达停止
  stopButton: {
    marginTop: 4,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#F2F3F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopText: {
    fontSize: 15,
    color: '#F53F3F',
  },
});
