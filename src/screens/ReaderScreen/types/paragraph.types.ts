/**
 * 正文段落业务类型
 *
 * - 阅读页正文段落组件的属性。
 * - 段落按句拆分渲染，书签标识、临时高亮与听书朗读高亮按句序号传入。
 */

import type { StyleProp, TextStyle } from 'react-native';

import type { ParagraphLayout } from '../../../types/reader.types';

/** 段落组件属性 */
export type ReaderParagraphProps = {
  /** 已拆好句子的段落 */
  paragraph: ParagraphLayout;
  /** 本段首句在整章内的句序号 */
  startSentenceIndex: number;
  /** 本章已收藏的句序号集合 */
  bookmarkedSentenceIndices: ReadonlySet<number>;
  /** 书签跳转后的临时高亮句；null 表示没有 */
  highlightSentenceIndex: number | null;
  /** 听书模式下正在朗读的句序号；null 表示没有 */
  speakingSentenceIndex?: number | null;
  /** 听书模式下点击句子的回调；不传表示句级不可点击（阅读模式） */
  onPressSentence?: (sentenceIndex: number) => void;
  /** 外观样式：字号 / 行高 / 字色 / 段间距，由阅读设置生成 */
  textStyle: StyleProp<TextStyle>;
};
