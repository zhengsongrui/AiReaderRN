/**
 * 听书语速步进控件
 *
 * - 设置页与阅读页暂停弹窗共用：标题「语速」+ − 当前值 +。
 * - 档位 0.6x ~ 1.6x，步长 0.1x；到达边界时对应按钮置灰禁用。
 */

import { Pressable, Text, View } from 'react-native';

import {
  clampTtsSpeed,
  formatTtsSpeed,
} from '../../services/common/listenSettings';
import {
  TTS_SPEED_MAX,
  TTS_SPEED_MIN,
  TTS_SPEED_STEP,
} from '../../services/common/listenSettings.constants';
import { styles } from './styles';

/** 语速步进控件属性 */
export type TtsSpeedStepperProps = {
  /** 当前语速档位：10 = 1.0x */
  speed: number;
  /** 语速变化回调：只传合法档位 */
  onChange: (speed: number) => void;
};

/** 语速行：标题 + − 值 + 档位按钮 */
function TtsSpeedStepper({ speed, onChange }: TtsSpeedStepperProps) {
  // 当前档位是否还能继续调整
  const canDecrease = speed > TTS_SPEED_MIN;
  const canIncrease = speed < TTS_SPEED_MAX;

  return (
    <View style={styles.row}>
      <Text style={styles.label}>语速</Text>
      <View style={styles.stepper}>
        <Pressable
          style={[styles.stepButton, !canDecrease && styles.stepButtonDisabled]}
          onPress={() => onChange(clampTtsSpeed(speed - TTS_SPEED_STEP))}
          disabled={!canDecrease}
          accessibilityRole="button"
          accessibilityLabel="减小语速"
        >
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <Text style={styles.value}>{formatTtsSpeed(speed)}</Text>
        <Pressable
          style={[styles.stepButton, !canIncrease && styles.stepButtonDisabled]}
          onPress={() => onChange(clampTtsSpeed(speed + TTS_SPEED_STEP))}
          disabled={!canIncrease}
          accessibilityRole="button"
          accessibilityLabel="增大语速"
        >
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default TtsSpeedStepper;
