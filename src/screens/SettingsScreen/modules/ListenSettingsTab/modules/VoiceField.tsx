/**
 * 听书设置 · 音色字段
 *
 * - 字段标题 + 刷新按钮 + 加载 / 失败 / 空列表提示 + 音色选择器。
 * - CloneTTS 与语气 TTS 表单共用，避免两处重复维护同一块交互与文案结构。
 */

import { Pressable, Text, View } from 'react-native';

import type { VoicesState } from '../common/useVoiceList';
import VoicePicker, { type VoicePickerOption } from './VoicePicker';
import { styles } from '../styles';

/** 默认音色选项：不传音色参数，由服务端当前音色兜底 */
const DEFAULT_VOICE_OPTION: VoicePickerOption = { id: '', name: '默认音色' };

/** 音色字段属性 */
export type VoiceFieldProps = {
  /** 音色列表加载状态 */
  state: VoicesState;
  /** 加载失败时展示的提示文案（不同服务名不同） */
  errorText: string;
  /** 可选音色（不含默认音色项） */
  options: VoicePickerOption[];
  /** 当前选中值 */
  selectedId: string;
  /** 选中音色 */
  onSelect: (id: string) => void;
  /** 点击刷新音色列表 */
  onRefresh: () => void;
};

/** 音色字段：标题行 + 状态提示 + 音色选择器 */
function VoiceField({
  state,
  errorText,
  options,
  selectedId,
  onSelect,
  onRefresh,
}: VoiceFieldProps) {
  const loading = state === 'loading';

  return (
    <View style={styles.field}>
      <View style={styles.fieldHeader}>
        <Text style={styles.fieldHeaderLabel}>音色</Text>
        <Pressable
          style={[styles.refreshButton, loading && styles.refreshButtonDisabled]}
          onPress={onRefresh}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel="刷新音色列表"
        >
          <Text style={styles.refreshButtonText}>刷新</Text>
        </Pressable>
      </View>
      {loading ? <Text style={styles.hint}>正在获取音色列表…</Text> : null}
      {state === 'error' ? (
        <Text style={styles.errorHint}>{errorText}</Text>
      ) : null}
      {state === 'ready' && options.length === 0 ? (
        <Text style={styles.hint}>服务未返回音色，使用默认音色。</Text>
      ) : null}
      <VoicePicker
        title="音色"
        options={[DEFAULT_VOICE_OPTION, ...options]}
        selectedId={selectedId}
        onSelect={onSelect}
      />
    </View>
  );
}

export default VoiceField;
