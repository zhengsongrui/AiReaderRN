/**
 * 阅读页 · 底部翻章栏（上一章 / 章节计数 / 下一章）
 *
 * - 只做展示与向上抛翻章事件，边界章节由父组件通过 hasPrev / hasNext 置灰。
 * - 底部 paddingBottom 由父组件按安全区传入，避免被手势条遮挡。
 */

import { Pressable, Text, View } from 'react-native';

import type { ReaderFooterProps } from '../../types/readerChrome.types';
import { FOOTER_VERTICAL_PADDING } from './footer.constants';
import { styles } from './styles';

/** 翻章栏：小号描边按钮分列两侧，章节计数居中，边界章节置灰 */
function ReaderFooter({
  counter,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  bottomInset,
}: ReaderFooterProps) {
  return (
    <View
      style={[
        styles.footer,
        { paddingBottom: bottomInset + FOOTER_VERTICAL_PADDING },
      ]}
    >
      <Pressable
        style={[styles.navButton, !hasPrev && styles.navButtonDisabled]}
        disabled={!hasPrev}
        onPress={onPrev}
        accessibilityRole="button"
      >
        <Text style={styles.navText}>上一章</Text>
      </Pressable>
      {/* 章节计数：位于上一章 / 下一章之间 */}
      <Text style={styles.counter}>{counter}</Text>
      <Pressable
        style={[styles.navButton, !hasNext && styles.navButtonDisabled]}
        disabled={!hasNext}
        onPress={onNext}
        accessibilityRole="button"
      >
        <Text style={styles.navText}>下一章</Text>
      </Pressable>
    </View>
  );
}

export default ReaderFooter;
