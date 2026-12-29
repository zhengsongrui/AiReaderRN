/**
 * 阅读页 · 阅读设置底部弹窗
 *
 * - 载体：RN 内置 Modal，半透明遮罩 + 底部卡片，点击遮罩或“完成”关闭。
 * - 八项设置：背景色、壁纸、背景透明度、字体大小、字体粗细、字体颜色、行间距、段间距。
 * - 颜色用预置色板点选，数值项用 −/+ 档位按钮，字重用常规 / 加粗两档按钮，不引入原生滑杆依赖。
 * - 壁纸行只保留齿轮入口跳设置页壁纸管理：壁纸的启用 / 删除 / 拖动排序都在设置页做。
 * - 修改即时抛给阅读页生效；持久化由 useReaderSettings 负责，本组件不碰数据库。
 */

import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import SettingIcon from '../../../../components/SettingIcon';
import { stepValue } from '../../../../services/reader/readerStyle';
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
} from '../../../../services/reader/readerStyle.constants';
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

/** 色板行：标题 + 一排圆形色块，选中项加主题绿描边 */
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

/** 档位行属性：数值项统一由行内按步长取整并夹取边界 */
type StepperRowProps = {
  /** 行标题 */
  label: string;
  /** 当前值 */
  value: number;
  /** 下限与上限 */
  min: number;
  max: number;
  /** 步长 */
  step: number;
  /** 当前值展示文案，如 17px / 80% */
  format: (value: number) => string;
  /** 步进后提交新值 */
  onChange: (value: number) => void;
};

/** 档位行：标题 + − 值 +，到边界时按钮置灰 */
function StepperRow({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: StepperRowProps) {
  const canDecrease = value > min;
  const canIncrease = value < max;
  /** 按当前值与方向取整并夹取边界，保证停在合法档位 */
  const stepBy = (delta: number) =>
    onChange(stepValue(value + delta, step, min, max));

  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.stepper}>
        <Pressable
          style={[styles.stepButton, !canDecrease && styles.stepButtonDisabled]}
          onPress={() => stepBy(-step)}
          disabled={!canDecrease}
          accessibilityRole="button"
          accessibilityLabel={`减小${label}`}
        >
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <Text style={styles.value}>{format(value)}</Text>
        <Pressable
          style={[styles.stepButton, !canIncrease && styles.stepButtonDisabled]}
          onPress={() => stepBy(step)}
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
  onOpenWallpaperManager,
  onClose,
}: ReaderSettingsSheetProps) {
  // 底部安全区：避免最后一行被 Android 导航栏 / iOS 手势条压住
  const insets = useSafeAreaInsets();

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

          {/* 壁纸：本行只做入口，启用 / 删除 / 拖动排序都在设置页壁纸管理里 */}
          <View style={styles.row}>
            <Text style={styles.label}>壁纸</Text>
            <View style={styles.wallpaperEntry}>
              <Pressable
                hitSlop={8}
                onPress={onOpenWallpaperManager}
                style={styles.wallpaperEntryButton}
                accessibilityRole="button"
                accessibilityLabel="前往壁纸管理"
              >
                <SettingIcon size={18} color="#4E5969" />
              </Pressable>
            </View>
          </View>

          {/* 背景透明度：30% - 100%，步长 10% */}
          <StepperRow
            label="背景透明度"
            value={settings.backgroundOpacity}
            min={OPACITY_MIN}
            max={OPACITY_MAX}
            step={OPACITY_STEP}
            format={value => `${Math.round(value * 100)}%`}
            onChange={backgroundOpacity => onChange({ backgroundOpacity })}
          />

          {/* 字体大小：12 - 28px */}
          <StepperRow
            label="字体大小"
            value={settings.fontSize}
            min={FONT_SIZE_MIN}
            max={FONT_SIZE_MAX}
            step={FONT_SIZE_STEP}
            format={value => `${value}px`}
            onChange={fontSize => onChange({ fontSize })}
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
            value={settings.lineHeight}
            min={LINE_HEIGHT_MIN}
            max={LINE_HEIGHT_MAX}
            step={LINE_HEIGHT_STEP}
            format={value => `${value}px`}
            onChange={lineHeight => onChange({ lineHeight })}
          />

          {/* 段间距：0 - 32px */}
          <StepperRow
            label="段间距"
            value={settings.paragraphSpacing}
            min={PARAGRAPH_SPACING_MIN}
            max={PARAGRAPH_SPACING_MAX}
            step={PARAGRAPH_SPACING_STEP}
            format={value => `${value}px`}
            onChange={paragraphSpacing => onChange({ paragraphSpacing })}
          />
        </View>
      </View>
    </Modal>
  );
}

export default ReaderSettingsSheet;
