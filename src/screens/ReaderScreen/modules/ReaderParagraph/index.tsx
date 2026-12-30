/**
 * 阅读页 · 正文段落
 *
 * - 一个段落对应一个 Text（类似 p），段内每句对应一个嵌套 Text（类似 span）。
 * - 必须用嵌套 Text 而不是 View：句子要保持行内流式排版，View 会强制分块换行。
 * - 已收藏段落整段显示琥珀色加粗下划线，并在段落第一行左侧绝对定位一个书签图标；
 *   书签跳转目标句显示黄色高亮，正在朗读的句子显示橙黄高亮。
 * - 外观样式（字号 / 行高 / 字色 / 段间距）由父级传入，句级只叠加标识样式。
 * - 句级 Text 只在听书模式绑定 onPress（点句朗读）；阅读模式不绑定，收藏入口在底部操作栏。
 * - memo：段落对象、收藏标记与外观对象稳定时，操作栏显隐等父级状态不会重渲正文。
 */

import { memo } from 'react';
import { Text, View } from 'react-native';

import type { ReaderParagraphProps } from '../../types/paragraph.types';
import { styles } from './styles';

/** 单段正文：段内逐句渲染为 span，保持自然换行 */
function ReaderParagraph({
  paragraph,
  startSentenceIndex,
  bookmarked,
  highlightSentenceIndex,
  speakingSentenceIndex,
  onPressSentence,
  textStyle,
}: ReaderParagraphProps) {
  return (
    // 外层 View 仅用于承载绝对定位的段首书签图标，不参与正文排版流
    <View style={styles.paragraphWrap}>
      {bookmarked ? (
        <Text
          style={styles.bookmarkIcon}
          accessible={false}
          importantForAccessibility="no"
        >
          🔖
        </Text>
      ) : null}
      {/* 外观样式加在段落 Text 上，嵌套句自动继承字号 / 行高 / 字色 */}
      <Text
        style={[
          styles.paragraph,
          textStyle,
          bookmarked && styles.bookmarkedParagraph,
        ]}
      >
        {paragraph.sentences.map((sentence, index) => {
          const sentenceIndex = startSentenceIndex + index;
          // 朗读高亮优先于书签跳转；段落书签下划线由段落 Text 统一提供
          const sentenceStyle =
            sentenceIndex === speakingSentenceIndex
              ? styles.speakingSentence
              : sentenceIndex === highlightSentenceIndex
                ? styles.highlightedSentence
                : undefined;

          return (
            <Text
              key={index}
              style={sentenceStyle}
              // 只在听书模式传入回调时绑定点击；其余模式保持纯文本
              onPress={
                onPressSentence
                  ? () => onPressSentence(sentenceIndex)
                  : undefined
              }
            >
              {sentence}
            </Text>
          );
        })}
      </Text>
    </View>
  );
}

export default memo(ReaderParagraph);
