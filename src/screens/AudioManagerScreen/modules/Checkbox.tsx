/**
 * 音频管理页 · 勾选框
 *
 * - 只做展示：未选为描边白底方框，已选为主色底 + 白色对勾。
 * - 点击由外层 Pressable 处理，保持原有 accessibilityRole="checkbox" 语义不变。
 */

import { StyleSheet, Text, View } from 'react-native';

import { PAGE_COLORS } from '../styles';

/** 勾选框属性 */
type CheckboxProps = {
  /** 是否已勾选 */
  checked: boolean;
  /** 边长（像素），默认 16 */
  size?: number;
};

function Checkbox({ checked, size = 16 }: CheckboxProps) {
  return (
    <View
      style={[
        styles.box,
        { width: size, height: size, borderRadius: size / 4 },
        checked && styles.boxChecked,
      ]}
    >
      {checked ? <Text style={styles.tick}>✓</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // 未选：白底 + 浅灰描边
  box: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#C9CDD4',
    backgroundColor: '#FFFFFF',
  },
  // 已选：主色底 + 同色描边
  boxChecked: {
    borderColor: PAGE_COLORS.PRIMARY,
    backgroundColor: PAGE_COLORS.PRIMARY,
  },
  // 白色对勾：行高收紧，避免在小方框里垂直偏移
  tick: {
    fontSize: 11,
    lineHeight: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});

export default Checkbox;
