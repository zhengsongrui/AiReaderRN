/**
 * 听书悬浮按钮组 · 静态样式
 *
 * 位置（bottom）由组件按运行期安全区叠加，这里只放尺寸与外观。
 */

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  // 右下角竖向按钮组：跟字开关在上，暂停按钮在下
  group: {
    position: 'absolute',
    right: 16,
    alignItems: 'center',
  },
  // 圆形悬浮按钮：与底部操作栏同色，阴影用于和正文区分层级
  button: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
  },
  // 暂停按钮：深色底 + 暂停图标
  pauseButton: {
    backgroundColor: 'rgba(32, 36, 42, 0.96)',
  },
  // 跟字按钮与暂停按钮的间距
  followButton: {
    marginBottom: 12,
  },
  // 跟字开启：橙黄色高亮底，与关闭态区分
  followActive: {
    backgroundColor: '#FFB74D',
  },
  // 跟字关闭：与暂停按钮同色
  followInactive: {
    backgroundColor: 'rgba(32, 36, 42, 0.96)',
  },
  // 跟字按钮文字：开启时用深色字，在橙黄底上保证对比
  followText: {
    fontSize: 18,
    lineHeight: 16,
    color: '#1D2129',
  },
  // 跟字关闭时文字变灰，进一步区分两态
  followTextInactive: {
    color: '#8A9099',
  },
  // 暂停图标：用字形代替图片资源，随文字颜色走
  icon: {
    fontSize: 20,
    lineHeight: 24,
    color: '#F2F3F5',
  },
});
