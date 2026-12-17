/**
 * 阅读页 · 阅读设置底部弹窗
 *
 * - 载体：RN 内置 Modal，半透明遮罩 + 底部卡片，点击遮罩或“完成”关闭。
 * - 七项设置：背景色、背景透明度、字体大小、字体粗细、字体颜色、行间距、段间距。
 * - 颜色用预置色板点选，数值项用 −/+ 档位按钮，字重用常规 / 加粗两档按钮，不引入原生滑杆依赖。
 * - 修改即时抛给阅读页生效；持久化由 useReaderSettings 负责，本组件不碰数据库。
 */

import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BACKGROUND_COLORS,
  FONT_COLORS,
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  FONT_SIZE_STEP,
  FONT_WEIGHT_OPTIONS,
  LINE_HEIGHT_MAX,
  LINE_HEIGHT_MIN,
  LINE_HEIGHT_STEP,
  OPACITY_MAX,
  OPACITY_MIN,
  OPACITY_STEP,
  PARAGRAPH_SPACING_MAX,
  PARAGRAPH_SPACING_MIN,
  PARAGRAPH_SPACING_STEP,
  stepValue,
} from '../../../../services/reader/readerStyle';
import type { ReaderSettingsSheetProps } from '../../types/readerSettings.types';
import { styles } from './styles';

/** 色板行属性 */
type ColorRowProps = {
  /** 行标题 */
  label: string;
  /** 可选颜色 */
  colors: string[];
  /** 当前选中颜色 */
  value: string;
  /** 点选颜色 */
  onSelect: (color: string) => void;
};

/** 色板行：标题 + 一排圆形色块，选中项加蓝色描边 */
function ColorRow({ label, colors, value, onSelect }: ColorRowProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.colors}>
        {colors.map(color => (
          <Pressable
            key={color}
            // 选中态样式追加在后，边框覆盖常态描边，背景色仍保留
            style={[
              styles.swatch,
              { backgroundColor: color },
              color === value && styles.swatchSelected,
            ]}
            onPress={() => onSelect(color)}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${color}`}
            accessibilityState={{ selected: color === value }}
          />
        ))}
      </View>
    </View>
  );
}

/** 档位行属性 */
type StepperRowProps = {
  /** 行标题 */
  label: string;
  /** 当前值文案，如 17px / 80% */
  valueText: string;
  /** 是否还能减小 / 增大 */
  canDecrease: boolean;
  canIncrease: boolean;
  onDecrease: () => void;
  onIncrease: () => void;
};

/** 档位行：标题 + − 值 +，到边界时按钮置灰 */
function StepperRow({
  label,
  valueText,
  canDecrease,
  canIncrease,
  onDecrease,
  onIncrease,
}: StepperRowProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.stepper}>
        <Pressable
          style={[styles.stepButton, !canDecrease && styles.stepButtonDisabled]}
          onPress={onDecrease}
          disabled={!canDecrease}
          accessibilityRole="button"
          accessibilityLabel={`减小${label}`}
        >
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <Text style={styles.value}>{valueText}</Text>
        <Pressable
          style={[styles.stepButton, !canIncrease && styles.stepButtonDisabled]}
          onPress={onIncrease}
          disabled={!canIncrease}
          accessibilityRole="button"
          accessibilityLabel={`增大${label}`}
        >
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** 阅读设置弹窗：展示当前设置并把变更向上抛出 */
function ReaderSettingsSheet({
  visible,
  settings,
  onChange,
  onClose,
}: ReaderSettingsSheetProps) {
  // 底部安全区：避免最后一行被 Android 导航栏 / iOS 手势条压住
  const insets = useSafeAreaInsets();

  // 数值项统一“当前值 + 步长 → 取整并夹取边界”，保证停在合法档位
  const stepFontSize = (delta: number) =>
    onChange({
      fontSize: stepValue(
        settings.fontSize + delta,
        FONT_SIZE_STEP,
        FONT_SIZE_MIN,
        FONT_SIZE_MAX,
      ),
    });
  const stepLineHeight = (delta: number) =>
    onChange({
      lineHeight: stepValue(
        settings.lineHeight + delta,
        LINE_HEIGHT_STEP,
        LINE_HEIGHT_MIN,
        LINE_HEIGHT_MAX,
      ),
    });
  const stepParagraphSpacing = (delta: number) =>
    onChange({
      paragraphSpacing: stepValue(
        settings.paragraphSpacing + delta,
        PARAGRAPH_SPACING_STEP,
        PARAGRAPH_SPACING_MIN,
        PARAGRAPH_SPACING_MAX,
      ),
    });
  const stepOpacity = (delta: number) =>
    onChange({
      backgroundOpacity: stepValue(
        settings.backgroundOpacity + delta,
        OPACITY_STEP,
        OPACITY_MIN,
        OPACITY_MAX,
      ),
    });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      // Android 返回键关闭：与点击遮罩、“完成”保持一致
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* 遮罩：绝对铺满，点击关闭；卡片不是其子节点，不会误关 */}
        <Pressable style={styles.backdrop} onPress={onClose} />

        {/* 底部卡片：底部留出安全区间距 */}
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.header}>
            <Text style={styles.title}>阅读设置</Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="完成"
              hitSlop={8}
            >
              <Text style={styles.done}>完成</Text>
            </Pressable>
          </View>

          {/* 背景色：预置色板点选 */}
          <ColorRow
            label="背景色"
            colors={BACKGROUND_COLORS}
            value={settings.backgroundColor}
            onSelect={backgroundColor => onChange({ backgroundColor })}
          />

          {/* 背景透明度：30% - 100%，步长 10% */}
          <StepperRow
            label="背景透明度"
            valueText={`${Math.round(settings.backgroundOpacity * 100)}%`}
            canDecrease={settings.backgroundOpacity > OPACITY_MIN}
            canIncrease={settings.backgroundOpacity < OPACITY_MAX}
            onDecrease={() => stepOpacity(-OPACITY_STEP)}
            onIncrease={() => stepOpacity(OPACITY_STEP)}
          />

          {/* 字体大小：12 - 28px */}
          <StepperRow
            label="字体大小"
            valueText={`${settings.fontSize}px`}
            canDecrease={settings.fontSize > FONT_SIZE_MIN}
            canIncrease={settings.fontSize < FONT_SIZE_MAX}
            onDecrease={() => stepFontSize(-FONT_SIZE_STEP)}
            onIncrease={() => stepFontSize(FONT_SIZE_STEP)}
          />

          {/* 字体粗细：常规 / 加粗两档点选 */}
          <View style={styles.row}>
            <Text style={styles.label}>字体粗细</Text>
            <View style={styles.options}>
              {FONT_WEIGHT_OPTIONS.map(option => {
                const selected = settings.fontWeight === option.value;
                return (
                  <Pressable
                    key={option.value}
                    style={[styles.option, selected && styles.optionSelected]}
                    onPress={() => onChange({ fontWeight: option.value })}
                    accessibilityRole="button"
                    accessibilityLabel={`字体粗细 ${option.label}`}
                    accessibilityState={{ selected }}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        selected && styles.optionTextSelected,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* 字体颜色：与背景色板独立，深色背景可切到白色 */}
          <ColorRow
            label="字体颜色"
            colors={FONT_COLORS}
            value={settings.fontColor}
            onSelect={fontColor => onChange({ fontColor })}
          />

          {/* 行间距：16 - 48px */}
          <StepperRow
            label="行间距"
            valueText={`${settings.lineHeight}px`}
            canDecrease={settings.lineHeight > LINE_HEIGHT_MIN}
            canIncrease={settings.lineHeight < LINE_HEIGHT_MAX}
            onDecrease={() => stepLineHeight(-LINE_HEIGHT_STEP)}
            onIncrease={() => stepLineHeight(LINE_HEIGHT_STEP)}
          />

          {/* 段间距：0 - 32px */}
          <StepperRow
            label="段间距"
            valueText={`${settings.paragraphSpacing}px`}
            canDecrease={settings.paragraphSpacing > PARAGRAPH_SPACING_MIN}
            canIncrease={settings.paragraphSpacing < PARAGRAPH_SPACING_MAX}
            onDecrease={() => stepParagraphSpacing(-PARAGRAPH_SPACING_STEP)}
            onIncrease={() => stepParagraphSpacing(PARAGRAPH_SPACING_STEP)}
          />
        </View>
      </View>
    </Modal>
  );
}

export default ReaderSettingsSheet;
