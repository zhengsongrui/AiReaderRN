/**
 * 阅读页 · 听书设置底部栏
 *
 * - 载体：RN 内置 Modal，半透明遮罩 + 底部卡片。
 * - 可切换当前听书 TTS 引擎并调整语速，修改即时保存到听书设置。
 * - 点击遮罩或 Android 返回键 = 继续阅读：支持续播时接续当前句，否则重读当前高亮句。
 * - 下方保留「停止听书」按钮。
 */

import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import TtsSpeedStepper from '../../../../components/TtsSpeedStepper';
import { supportsTtsSpeed } from '../../../../services/common/listenSettings';
import { TTS_ENGINE_OPTIONS } from '../../../../services/common/listenSettings.constants';
import type { ReaderListenSheetProps } from '../../types/listen.types';
import { styles } from './styles';

/** 听书设置底部栏：引擎切换、语速调整、停止听书与继续阅读 */
function ReaderListenSheet({
  visible,
  onClose,
  onStop,
  engineId,
  speed,
  onChangeEngine,
  onChangeSpeed,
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

          {/* 朗读引擎：切换后保存设置，关闭弹窗继续阅读时按配置续播或重读当前句 */}
          <View style={styles.engineRow}>
            <Text style={styles.engineLabel}>朗读引擎</Text>
            <View style={styles.engineOptions}>
              {TTS_ENGINE_OPTIONS.map(option => {
                const selected = option.id === engineId;
                return (
                  <Pressable
                    key={option.id}
                    style={[
                      styles.engineOption,
                      selected && styles.engineOptionSelected,
                    ]}
                    onPress={() => onChangeEngine(option.id)}
                    accessibilityRole="button"
                    accessibilityLabel={option.label}
                    accessibilityState={{ selected }}
                  >
                    <Text
                      style={[
                        styles.engineOptionText,
                        selected && styles.engineOptionTextSelected,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* 语速：调整当前引擎的语速档位，与设置页共用同一份配置；音频播放不可调语速 */}
          {supportsTtsSpeed(engineId) ? (
            <TtsSpeedStepper speed={speed} onChange={onChangeSpeed} />
          ) : (
            <Text style={styles.speedHint}>音频播放不支持语速调整</Text>
          )}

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
