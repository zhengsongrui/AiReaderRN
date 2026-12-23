/**
 * 听书设置 tab · CloneTTS 参数表单
 *
 * - 配置服务地址、音色（GET /api/voices）、语速、预取句数与试听。
 * - 所有选项改动即写库；服务地址失焦只做归一，空值回落默认地址。
 * - 音色列表加载 / 刷新与字段展示复用 useVoiceList 与 VoiceField。
 */

import { Text, TextInput, View } from 'react-native';

import TtsSpeedStepper from '../../../../../components/TtsSpeedStepper';
import {
  clampTtsPrefetchCount,
  formatTtsPrefetchCount,
  updateListenSettings,
} from '../../../../../services/common/listenSettings';
import {
  DEFAULT_CLONE_BASE_URL,
  TTS_PREFETCH_MAX,
  TTS_PREFETCH_MIN,
  TTS_PREFETCH_STEP,
} from '../../../../../services/common/listenSettings.constants';
import { parseCloneTtsVoices } from '../../../../../services/settings/ttsVoiceParsers';
import { useVoiceList } from '../common/useVoiceList';
import PreviewButton from '../modules/PreviewButton';
import StepperRow from '../modules/StepperRow';
import VoiceField from '../modules/VoiceField';
import type { VoicePickerOption } from '../modules/VoicePicker';
import { styles } from '../styles';

/** CloneTTS 参数表单属性 */
export type CloneTtsFormProps = {
  /** 已保存的服务地址 */
  baseUrl: string;
  /** 已保存的音色别名，空串为默认音色 */
  voice: string;
  /** 已保存的语速档位 */
  speed: number;
  /** 已保存的预取句数，0 表示关闭预取 */
  prefetchCount: number;
  /** 是否正在试听：由外层统一管理，切换引擎或离开页面时才能复位 */
  previewing: boolean;
  /** 试听失败提示 */
  previewError: string | null;
  /** 点击试听按钮 */
  onPreview: () => void;
};

/** CloneTTS 参数表单：服务地址 + 音色列表 + 语速 + 预取句数 + 试听 */
function CloneTtsForm({
  baseUrl,
  voice,
  speed,
  prefetchCount,
  previewing,
  previewError,
  onPreview,
}: CloneTtsFormProps) {
  /** 规整后的预取句数：边界判断与步进计算统一使用，避免脏数据时第一次点击无效 */
  const safePrefetchCount = clampTtsPrefetchCount(prefetchCount);
  /** 远端音色列表：地址变化自动加载，缓存命中直接展示 */
  const {
    voices,
    state: voicesState,
    refresh: refreshVoices,
  } = useVoiceList(`${baseUrl}/api/voices`, parseCloneTtsVoices);

  /** 失焦归一服务地址：去空白与末尾斜杠，空值回落默认地址 */
  const normalizeBaseUrl = () => {
    const trimmed = baseUrl.trim().replace(/\/+$/, '');
    const next = trimmed || DEFAULT_CLONE_BASE_URL;
    if (next !== baseUrl) {
      updateListenSettings({ cloneBaseUrl: next });
    }
  };

  /** 音色选项：CloneTTS 用别名作为值，附带别名与推理步数 */
  const voiceOptions: VoicePickerOption[] = voices.map(item => ({
    id: item.alias,
    name: item.name,
    meta: `${item.alias} · 精度${item.numSteps}`,
  }));

  return (
    <View>
      {/* 服务地址：改动即写库，失焦只做归一 */}
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>服务地址</Text>
        <TextInput
          style={styles.input}
          value={baseUrl}
          onChangeText={text => updateListenSettings({ cloneBaseUrl: text })}
          onBlur={normalizeBaseUrl}
          onSubmitEditing={normalizeBaseUrl}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder={DEFAULT_CLONE_BASE_URL}
          placeholderTextColor="#A9AEB8"
          accessibilityLabel="CloneTTS 服务地址"
        />
      </View>

      {/* 音色：字段标题行带刷新按钮，点击音色行弹出选项 */}
      <VoiceField
        state={voicesState}
        errorText="音色列表获取失败，请检查服务地址与 CloneTTS 服务是否开启"
        options={voiceOptions}
        selectedId={voice}
        onSelect={id => updateListenSettings({ cloneVoice: id })}
        onRefresh={refreshVoices}
      />

      {/* 语速：与暂停弹窗共用同一档位控件 */}
      <TtsSpeedStepper
        speed={speed}
        onChange={next => updateListenSettings({ cloneSpeed: next })}
      />

      {/* 预取句数：提前合成后续句子的数量，0 表示关闭 */}
      <StepperRow
        label="预取句数"
        valueText={formatTtsPrefetchCount(safePrefetchCount)}
        atMin={safePrefetchCount <= TTS_PREFETCH_MIN}
        atMax={safePrefetchCount >= TTS_PREFETCH_MAX}
        onMinus={() =>
          updateListenSettings({
            clonePrefetchCount: clampTtsPrefetchCount(
              safePrefetchCount - TTS_PREFETCH_STEP,
            ),
          })
        }
        onPlus={() =>
          updateListenSettings({
            clonePrefetchCount: clampTtsPrefetchCount(
              safePrefetchCount + TTS_PREFETCH_STEP,
            ),
          })
        }
        minusLabel="减少预取句数"
        plusLabel="增加预取句数"
      />
      <Text style={styles.hint}>提前合成后续句子可减少句间等待，0 为关闭。</Text>

      {/* 试听：使用当前服务地址、音色与语速朗读示例文本 */}
      <PreviewButton
        previewing={previewing}
        error={previewError}
        onPress={onPreview}
      />
    </View>
  );
}

export default CloneTtsForm;
