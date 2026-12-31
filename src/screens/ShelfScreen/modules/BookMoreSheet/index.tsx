/**
 * 书架条目 · 更多操作菜单
 *
 * - 载体：RN 内置 Modal，跨平台表现一致；原生 Alert 在 Android 最多只有 3 个按钮，
 *   无法容纳"本机精校 / AI精校 / 删除 / 取消"四项。
 * - 形态：底部弹出白色卡片，上部为三项操作，下部为独立分隔的"取消"，点击遮罩同样关闭。
 * - 职责：只做展示与向上抛事件；删除确认与文件删除等业务仍由书架页负责。
 */

import { Alert, Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { BookMoreSheetProps } from '../../types/shelfBooks.types';
import { styles } from './styles';

function BookMoreSheet({
  book,
  onClose,
  onDelete,
  onPolish,
}: BookMoreSheetProps) {
  // 底部安全区：避免菜单"取消"项被 Android 导航栏 / iOS 手势条压住
  const insets = useSafeAreaInsets();

  /** 未实现入口：先关闭菜单再提示，避免 Alert 被 Modal 遮挡 */
  const showComingSoon = (label: string) => {
    onClose();
    Alert.alert(`${label}开发中`, '该功能暂未开放');
  };

  return (
    <Modal
      visible={book !== null}
      transparent
      animationType="fade"
      // Android 返回键关闭：与点击遮罩、点击取消保持同一行为
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* 遮罩：绝对铺满并独立于卡片，点击即关闭；卡片不是其子节点，不会误关 */}
        <Pressable style={styles.backdrop} onPress={onClose} />

        {/* 底部卡片：底部留出安全区间距 */}
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
          {/* 标题：显示当前书名，避免误删其它书 */}
          <Text style={styles.title} numberOfLines={1}>
            {book?.name ?? ''}
          </Text>

          {/* 本机精校：本机纯代码精校并另存新书，执行与结果提示由书架页负责 */}
          <Pressable
            style={styles.item}
            onPress={() => book && onPolish(book)}
            accessibilityRole="button"
            accessibilityLabel="本机精校"
          >
            <Text style={styles.itemText}>本机精校</Text>
          </Pressable>

          {/* AI精校：暂未实现，点击给出明确提示 */}
          <Pressable
            style={styles.item}
            onPress={() => showComingSoon('AI精校')}
            accessibilityRole="button"
            accessibilityLabel="AI精校"
          >
            <Text style={styles.itemText}>AI精校</Text>
          </Pressable>

          {/* 删除：危险操作红色文案，点击把 book 抛回书架页走原有删除逻辑 */}
          <Pressable
            style={styles.item}
            onPress={() => book && onDelete(book)}
            accessibilityRole="button"
            accessibilityLabel="删除"
          >
            <Text style={[styles.itemText, styles.dangerText]}>删除</Text>
          </Pressable>

          {/* 取消：浅底独立条目，明确闭合入口 */}
          <Pressable
            style={[styles.item, styles.cancelItem]}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="取消"
          >
            <Text style={styles.itemText}>取消</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

export default BookMoreSheet;
