/**
 * 阅读页 · 正文段落样式
 *
 * 只负责单段正文的版式；外层内边距仍由 ReaderBody 的 bodyContent 控制。
 */

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  // 段落外层：作为书签图标绝对定位的参照物
  paragraphWrap: {
    position: 'relative',
  },
  paragraph: {
    fontSize: 17,
    lineHeight: 28,
    color: '#1D2129',
    // 段间距：句内行距由 lineHeight 控制，段与段之间留出呼吸感
    marginBottom: 12,
  },
  // 已收藏段落：整段琥珀色加粗下划线，常驻标识（不改变行高，对阅读的干扰最小）
  // Android 不支持调节下划线粗细，用 double 双下划线近似加粗
  bookmarkedParagraph: {
    textDecorationLine: 'underline',
    textDecorationStyle: 'double',
    textDecorationColor: '#F0B429',
  },
  // 段首书签图标：绝对定位在段落第一行左侧留白，不参与正文排版流
  bookmarkIcon: {
    position: 'absolute',
    left: -16,
    top: 4,
    fontSize: 12,
    lineHeight: 14,
  },
  // 书签跳转目标：更深的背景，与常驻书签标识区分
  highlightedSentence: {
    backgroundColor: '#FFE08A',
  },
  // 听书模式下正在朗读的句子：橙黄背景，与书签跳转的黄色高亮区分
  speakingSentence: {
    backgroundColor: '#FFB74D',
  },
});
