/**
 * 阅读页 · 听书设置底部栏
 *
 * - 载体：RN 内置 Modal，半透明遮罩 + 底部卡片。
 * - 点击遮罩或 Android 返回键 = 继续阅读：关闭底部栏并重读当前高亮句。
 * - 本轮只有一个「停止听书」按钮，后续设置项在卡片内追加。
 */

import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ReaderListenSheetProps } from '../../types/listen.types';
import { styles } from './styles';

/** 听书设置底部栏：停止听书与继续阅读 */
function ReaderListenSheet({
  visible,
  onClose,
  onStop,
}: ReaderListenSheetProps) {
  // 底部安全区：避免卡片被 Android 导航栏压住
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      // Android 返回键与点击遮罩一致：关闭底部栏并继续阅读
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* 遮罩：绝对铺满，点击继续阅读；卡片不是其子节点，不会误触 */}
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="继续阅读"
        />

        {/* 底部卡片：底部留出安全区间距 */}
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
          <Text style={styles.title}>听书设置</Text>

          <Pressable
            style={styles.stopButton}
            onPress={onStop}
            accessibilityRole="button"
            accessibilityLabel="停止听书"
          >
            <Text style={styles.stopText}>停止听书</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

export default ReaderListenSheet;
