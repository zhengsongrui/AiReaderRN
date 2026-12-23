/**
 * 阅读页 · 空态提示（无章节时的加载 / 失败 / 重试）
 *
 * - 只在还没有可读章节时出现，文案随解析状态变化。
 * - 解析失败时给出页内重试入口，无需返回书架再点一次。
 * - 只做展示与向上抛“重试”，不持有解析状态。
 */

import { Pressable, Text, View } from 'react-native';

import type { BookParseStatus } from '../../../../types/parse.types';
import type { ReaderHintProps } from '../../types/readerChrome.types';
import { styles } from './styles';

/** 按解析状态给出空态文案 */
function emptyHint(status: BookParseStatus, percent: number): string {
  if (status === 'error') {
    return '解析失败，请重试';
  }
  if (status === 'ready') {
    return '这本书没有可显示的章节';
  }
  return `正在建立目录 ${percent}%`;
}

/** 空态提示：文案 + 失败时的重试按钮 */
function ReaderHint({ status, percent, onRetry }: ReaderHintProps) {
  return (
    <View style={styles.hintArea}>
      <Text style={styles.hint}>{emptyHint(status, percent)}</Text>
      {status === 'error' ? (
        <Pressable
          style={styles.retryButton}
          onPress={onRetry}
          accessibilityRole="button"
          accessibilityLabel="重试解析"
        >
          <Text style={styles.retryText}>重试解析</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export default ReaderHint;
