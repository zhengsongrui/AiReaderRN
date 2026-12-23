/**
 * 听书设置 · 步进设置行
 *
 * - 预取句数这类整数档位共用：标签 + − 当前值 + 的步进版式。
 * - CloneTTS 与语气 TTS 参数表单共用，样式沿用本模块设置行。
 */

import { Pressable, Text, View } from 'react-native';

import { styles } from '../styles';

/** 步进行属性：标签 + 当前值 + 左右按钮 */
type StepperRowProps = {
  /** 行标签 */
  label: string;
  /** 当前值文案 */
  valueText: string;
  /** 是否已到下限（禁用减号） */
  atMin: boolean;
  /** 是否已到上限（禁用加号） */
  atMax: boolean;
  /** 点击减号 */
  onMinus: () => void;
  /** 点击加号 */
  onPlus: () => void;
  /** 减号无障碍标签 */
  minusLabel: string;
  /** 加号无障碍标签 */
  plusLabel: string;
};

/** 步进行：预取句数这类整数档位仍用步进版式 */
function StepperRow({
  label,
  valueText,
  atMin,
  atMax,
  onMinus,
  onPlus,
  minusLabel,
  plusLabel,
}: StepperRowProps) {
  return (
    <View style={styles.stepperRow}>
      <Text style={styles.stepperLabel}>{label}</Text>
      <View style={styles.stepper}>
        <Pressable
          style={[styles.stepButton, atMin && styles.stepButtonDisabled]}
          onPress={onMinus}
          disabled={atMin}
          accessibilityRole="button"
          accessibilityLabel={minusLabel}
        >
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <Text style={styles.stepperValue}>{valueText}</Text>
        <Pressable
          style={[styles.stepButton, atMax && styles.stepButtonDisabled]}
          onPress={onPlus}
          disabled={atMax}
          accessibilityRole="button"
          accessibilityLabel={plusLabel}
        >
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default StepperRow;
