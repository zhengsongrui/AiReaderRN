/**
 * 阅读页 · 正文段落
 *
 * - 一个段落对应一个 Text（类似 p），段内每句对应一个嵌套 Text（类似 span）。
 * - 必须用嵌套 Text 而不是 View：句子要保持行内流式排版，View 会强制分块换行。
 * - 句级 Text 先不绑定 onPress，后续点句高亮 / 点句播放语音可直接加在句上。
 * - memo：段落对象稳定时，底部操作栏显隐等父级状态变化不会重渲正文。
 */

import { memo } from 'react';
import { Text } from 'react-native';

import type { ParagraphLayout } from '../../../../services/books/chapterLayout';
import { styles } from './styles';

/** 段落组件属性 */
type Props = {
  /** 已拆好句子的段落 */
  paragraph: ParagraphLayout;
};

/** 单段正文：段内逐句渲染为 span，保持自然换行 */
function ReaderParagraph({ paragraph }: Props) {
  return (
    <Text style={styles.paragraph}>
      {paragraph.sentences.map((sentence, index) => (
        <Text key={index}>{sentence}</Text>
      ))}
    </Text>
  );
}

export default memo(ReaderParagraph);
