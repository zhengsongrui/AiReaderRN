/**
 * 阅读页 · 正文段落
 *
 * - 一个段落对应一个 Text（类似 p），段内每句对应一个嵌套 Text（类似 span）。
 * - 必须用嵌套 Text 而不是 View：句子要保持行内流式排版，View 会强制分块换行。
 * - 已收藏句显示琥珀色下划线；书签跳转目标句显示高亮背景。
 * - 外观样式（字号 / 行高 / 字色 / 段间距）由父级传入，句级只叠加标识样式。
 * - 句级 Text 不绑定 onPress，收藏入口在底部操作栏。
 * - memo：段落对象、标识集合与外观对象稳定时，操作栏显隐等父级状态不会重渲正文。
 */

import { memo } from 'react';
import { Text } from 'react-native';

import type { ReaderParagraphProps } from '../../types/paragraph.types';
import { styles } from './styles';

/** 单段正文：段内逐句渲染为 span，保持自然换行 */
function ReaderParagraph({
  paragraph,
  startSentenceIndex,
  bookmarkedSentenceIndices,
  highlightSentenceIndex,
  textStyle,
}: ReaderParagraphProps) {
  return (
    // 外观样式加在段落 Text 上，嵌套句自动继承字号 / 行高 / 字色
    <Text style={[styles.paragraph, textStyle]}>
      {paragraph.sentences.map((sentence, index) => {
        const sentenceIndex = startSentenceIndex + index;
        // 跳转目标优先于普通书签标识，保证点击书签后能看清落点
        const sentenceStyle =
          sentenceIndex === highlightSentenceIndex
            ? styles.highlightedSentence
            : bookmarkedSentenceIndices.has(sentenceIndex)
              ? styles.bookmarkedSentence
              : undefined;

        return (
          <Text key={index} style={sentenceStyle}>
            {sentence}
          </Text>
        );
      })}
    </Text>
  );
}

export default memo(ReaderParagraph);
