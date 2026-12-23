/**
 * 听书设置 tab · 试听按钮
 *
 * 系统语音、CloneTTS 与语气 TTS 参数区共用：只负责展示状态与触发，试听逻辑由外层统一管理。
 */
import { Pressable, Text, View } from 'react-native';

import { styles } from '../styles';

/** 试听按钮属性 */
export type PreviewButtonProps = {
  /** 是否正在试听（含等待音频合成） */
  previewing: boolean;
  /** 试听失败提示；null 表示无错误 */
  error: string | null;
  /** 点击：未试听时开始试听，试听中则停止 */
  onPress: () => void;
};

/** 试听按钮：正在试听时显示「停止试听」，失败时在下方展示提示 */
function PreviewButton({ previewing, error, onPress }: PreviewButtonProps) {
  return (
    <View style={styles.previewBlock}>
      <Pressable
        style={[styles.previewButton, previewing && styles.previewButtonActive]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={previewing ? '停止试听' : '试听'}
      >
        <Text
          style={[
            styles.previewButtonText,
            previewing && styles.previewButtonTextActive,
          ]}
        >
          {previewing ? '停止试听' : '试听'}
        </Text>
      </Pressable>
      {error ? <Text style={styles.errorHint}>{error}</Text> : null}
    </View>
  );
}

export default PreviewButton;
