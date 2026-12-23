/**
 * 听书设置 · 音色选择器
 *
 * - 收起时只占一行：显示当前音色名，点击弹出底部弹窗列出全部选项。
 * - 弹窗沿用阅读页听书设置的底部栏样式：透明遮罩 + 底部卡片 + 可滚动列表；
 *   点击遮罩或 Android 返回键关闭，选中后立即回调并关闭。
 * - 当前值不在选项里（音色列表未加载或离线）时直接回显已选 id，避免看起来像没选。
 */

import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styles } from '../styles';

/** 单个音色选项 */
export type VoicePickerOption = {
  /** 选中后写入设置的值：CloneTTS 用别名，语气 TTS 用音色 id，空串为默认音色 */
  id: string;
  /** 展示名 */
  name: string;
  /** 附加说明，如别名与推理步数 */
  meta?: string;
};

/** 音色选择器属性 */
type VoicePickerProps = {
  /** 弹窗标题，如「音色」/「参考音频」 */
  title: string;
  /** 选项列表 */
  options: VoicePickerOption[];
  /** 当前选中值 */
  selectedId: string;
  /** 选中某一项 */
  onSelect: (id: string) => void;
};

/** 没有匹配选项且当前值为空时的兜底文案 */
const EMPTY_SELECTED_TEXT = '默认音色';

/** 音色选择器：一行当前值 + 弹出单选弹窗 */
function VoicePicker({
  title,
  options,
  selectedId,
  onSelect,
}: VoicePickerProps) {
  /** 弹窗是否展开 */
  const [open, setOpen] = useState(false);
  // 底部安全区：避免底部卡片被 Android 导航栏压住
  const insets = useSafeAreaInsets();
  const selected = options.find(option => option.id === selectedId);
  const selectedName = selected?.name ?? (selectedId || EMPTY_SELECTED_TEXT);

  /** 点击某个选项：先收起弹窗，再回调选中值 */
  const handleSelect = (id: string) => {
    setOpen(false);
    onSelect(id);
  };

  return (
    <>
      {/* 当前值行：点击展开选项弹窗 */}
      <Pressable
        style={styles.pickerRow}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${title}：${selectedName}`}
      >
        <Text style={styles.pickerValue} numberOfLines={1}>
          {selectedName}
        </Text>
        <Text style={styles.pickerArrow}>▾</Text>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.pickerContainer}>
          {/* 遮罩：点击关闭；卡片不是其子节点，不会误触 */}
          <Pressable
            style={styles.pickerBackdrop}
            onPress={() => setOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="关闭选择"
          />
          {/* 底部卡片：底部叠加安全区，列表过长时内部滚动 */}
          <View
            style={[
              styles.pickerSheet,
              { paddingBottom: insets.bottom + 12 },
            ]}
          >
            <Text style={styles.pickerTitle}>{title}</Text>
            <ScrollView contentContainerStyle={styles.pickerListContent}>
              {options.map(option => {
                const isSelected = option.id === selectedId;
                return (
                  <Pressable
                    key={option.id || option.name}
                    style={[
                      styles.voiceOption,
                      isSelected && styles.voiceOptionSelected,
                    ]}
                    onPress={() => handleSelect(option.id)}
                    accessibilityRole="button"
                    accessibilityLabel={option.name}
                    accessibilityState={{ selected: isSelected }}
                  >
                    <Text
                      style={[
                        styles.voiceName,
                        isSelected && styles.voiceNameSelected,
                      ]}
                    >
                      {option.name}
                    </Text>
                    {option.meta ? (
                      <Text style={styles.voiceMeta}>{option.meta}</Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

export default VoicePicker;
