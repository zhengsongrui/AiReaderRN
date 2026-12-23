/**
 * 听书设置 tab · 语气 TTS 参数表单
 *
 * - 配置服务地址、音色（GET /voices）、语速、预取句数、语气浓度与情感模式。
 * - 所有选项改动即写库（文本输入也不再用失焦提交），退出 App 再进不会丢配置；失焦只做归一。
 * - 音色与模式 1 的参考音频都用点击弹出的选择器（VoicePicker），不再平铺长列表。
 * - 语气浓度与八维情感向量用滑块（ValueSliderRow）做精细控制，向量维度只用中文标签。
 * - 情感模式的三种选项控制子参数区：只渲染当前模式需要的那一个子参数模块。
 * - 音色列表加载 / 刷新与字段展示复用 useVoiceList 与 VoiceField。
 * - 本表单只读写听书设置；试听按钮复用外层统一的试听逻辑，不在表单内直接调用引擎。
 */

import { Pressable, Text, TextInput, View } from 'react-native';

import TtsSpeedStepper from '../../../../../components/TtsSpeedStepper';
import {
  DEFAULT_EMOTION_BASE_URL,
  EMOTION_ALPHA_STEP,
  clampEmotionAlpha,
  clampEmotionMode,
  clampEmotionVector,
} from '../../../../../services/common/emotionTtsSettings';
import {
  clampTtsPrefetchCount,
  formatTtsPrefetchCount,
  updateListenSettings,
} from '../../../../../services/common/listenSettings';
import {
  TTS_PREFETCH_MAX,
  TTS_PREFETCH_MIN,
  TTS_PREFETCH_STEP,
} from '../../../../../services/common/listenSettings.constants';
import { parseEmotionTtsVoices } from '../../../../../services/settings/ttsVoiceParsers';
import type { ListenSettings } from '../../../../../types/tts.types';
import { useVoiceList } from '../common/useVoiceList';
import PreviewButton from '../modules/PreviewButton';
import StepperRow from '../modules/StepperRow';
import ValueSliderRow from '../modules/ValueSliderRow';
import VoiceField from '../modules/VoiceField';
import VoicePicker, {
  type VoicePickerOption,
} from '../modules/VoicePicker';
import { styles } from '../styles';
import {
  EMOTION_MODE_OPTIONS,
  EMOTION_VECTOR_LABELS,
  VECTOR_STEP,
} from './emotionTts.constants';

/** 语气 TTS 参数表单属性 */
export type EmotionTtsFormProps = {
  /** 听书设置：表单直接读其中的语气 TTS 字段 */
  settings: ListenSettings;
  /** 是否正在试听：由外层统一管理，切换引擎或离开页面时才能复位 */
  previewing: boolean;
  /** 试听失败提示 */
  previewError: string | null;
  /** 点击试听按钮 */
  onPreview: () => void;
};

/** 语气 TTS 参数表单：地址 + 音色 + 语速 + 预取句数 + 语气浓度 + 情感模式与子参数 + 试听 */
function EmotionTtsForm({
  settings,
  previewing,
  previewError,
  onPreview,
}: EmotionTtsFormProps) {
  /** 远端音色列表：地址变化自动加载，缓存命中直接展示 */
  const {
    voices,
    state: voicesState,
    refresh: refreshVoices,
  } = useVoiceList(`${settings.emotionBaseUrl}/voices`, parseEmotionTtsVoices);

  // 规整后的数值：边界与展示统一使用，避免脏数据时控件状态异常
  const safePrefetchCount = clampTtsPrefetchCount(settings.emotionPrefetchCount);
  const safeAlpha = clampEmotionAlpha(settings.emotionAlpha);
  const safeMode = clampEmotionMode(settings.emotionMode);
  const safeVector = clampEmotionVector(settings.emotionVector);

  /** 音色选项：选中值写入音色 id，附加展示同 id 便于对照服务端 */
  const voiceOptions: VoicePickerOption[] = voices.map(item => ({
    id: item.id,
    name: item.name,
    meta: item.id,
  }));

  /** 失焦归一服务地址：去空白与末尾斜杠，空值回落默认地址 */
  const normalizeBaseUrl = () => {
    const trimmed = settings.emotionBaseUrl.trim().replace(/\/+$/, '');
    const next = trimmed || DEFAULT_EMOTION_BASE_URL;
    if (next !== settings.emotionBaseUrl) {
      updateListenSettings({ emotionBaseUrl: next });
    }
  };

  /** 失焦归一文本情感：去首尾空白 */
  const normalizeText = () => {
    const next = settings.emotionText.trim();
    if (next !== settings.emotionText) {
      updateListenSettings({ emotionText: next });
    }
  };

  /** 更新八维向量的某一维：只改该维，其余维度保持不变 */
  const updateVectorDimension = (index: number, next: number) => {
    const changed = safeVector.map((item, i) => (i === index ? next : item));
    updateListenSettings({ emotionVector: clampEmotionVector(changed) });
  };

  return (
    <View>
      {/* 服务地址：改动即写库，失焦只做归一 */}
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>服务地址</Text>
        <TextInput
          style={styles.input}
          value={settings.emotionBaseUrl}
          onChangeText={text => updateListenSettings({ emotionBaseUrl: text })}
          onBlur={normalizeBaseUrl}
          onSubmitEditing={normalizeBaseUrl}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder={DEFAULT_EMOTION_BASE_URL}
          placeholderTextColor="#A9AEB8"
          accessibilityLabel="语气 TTS 服务地址"
        />
      </View>

      {/* 音色：字段标题行带刷新按钮，点击音色行弹出选项 */}
      <VoiceField
        state={voicesState}
        errorText="音色列表获取失败，请检查服务地址与语气 TTS 服务是否开启"
        options={voiceOptions}
        selectedId={settings.emotionVoice}
        onSelect={id => updateListenSettings({ emotionVoice: id })}
        onRefresh={refreshVoices}
      />

      {/* 语速：与暂停弹窗共用同一档位控件 */}
      <TtsSpeedStepper
        speed={settings.emotionSpeed}
        onChange={next => updateListenSettings({ emotionSpeed: next })}
      />

      {/* 预取句数：提前合成后续句子的数量，0 表示关闭 */}
      <StepperRow
        label="预取句数"
        valueText={formatTtsPrefetchCount(safePrefetchCount)}
        atMin={safePrefetchCount <= TTS_PREFETCH_MIN}
        atMax={safePrefetchCount >= TTS_PREFETCH_MAX}
        onMinus={() =>
          updateListenSettings({
            emotionPrefetchCount: clampTtsPrefetchCount(
              safePrefetchCount - TTS_PREFETCH_STEP,
            ),
          })
        }
        onPlus={() =>
          updateListenSettings({
            emotionPrefetchCount: clampTtsPrefetchCount(
              safePrefetchCount + TTS_PREFETCH_STEP,
            ),
          })
        }
        minusLabel="减少预取句数"
        plusLabel="增加预取句数"
      />
      <Text style={styles.hint}>提前合成后续句子可减少句间等待，0 为关闭。</Text>

      {/* 语气浓度：对应接口 emoAlpha，范围 0~1，滑块 0.01 步长 */}
      <ValueSliderRow
        label="语气浓度"
        value={safeAlpha}
        step={EMOTION_ALPHA_STEP}
        onChange={next =>
          updateListenSettings({ emotionAlpha: clampEmotionAlpha(next) })
        }
      />
      <Text style={styles.hint}>语气浓度对应接口 emoAlpha，范围 0~1。</Text>

      {/* 情感模式：三种选项，控制下方子参数区只渲染当前模式 */}
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>情感模式</Text>
        <View style={styles.engineOptions}>
          {EMOTION_MODE_OPTIONS.map(option => {
            const selected = safeMode === option.id;
            return (
              <Pressable
                key={option.id}
                style={[
                  styles.engineOption,
                  selected && styles.engineOptionSelected,
                ]}
                onPress={() => updateListenSettings({ emotionMode: option.id })}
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

      {/* 子参数：只渲染当前情感模式需要的字段 */}
      {safeMode === 1 ? (
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>参考音频</Text>
          {voices.length === 0 ? (
            <Text style={styles.hint}>
              暂无可选音色，请先刷新上方音色列表。
            </Text>
          ) : null}
          {/* 参考音频同样通过选择音色：点击弹出选项，选中即用该音色的参考音频 */}
          <VoicePicker
            title="参考音频"
            options={voiceOptions}
            selectedId={settings.emotionAudioPrompt}
            onSelect={id => updateListenSettings({ emotionAudioPrompt: id })}
          />
          <Text style={styles.hint}>
            对应接口 emoAudioPrompt：选择音色即用该音色的参考音频。
          </Text>
        </View>
      ) : null}
      {safeMode === 2 ? (
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>八维情感向量</Text>
          {EMOTION_VECTOR_LABELS.map((label, index) => (
            <ValueSliderRow
              key={label}
              label={label}
              value={safeVector[index] ?? 0}
              step={VECTOR_STEP}
              onChange={next => updateVectorDimension(index, next)}
            />
          ))}
          <Text style={styles.hint}>
            对应接口 emoVector：依次为喜、怒、哀、惧、厌、郁、惊、静，各维范围 0~1。
          </Text>
        </View>
      ) : null}
      {safeMode === 3 ? (
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>文本情感</Text>
          <TextInput
            style={styles.input}
            value={settings.emotionText}
            onChangeText={text => updateListenSettings({ emotionText: text })}
            onBlur={normalizeText}
            onSubmitEditing={normalizeText}
            placeholder="如：开心地说"
            placeholderTextColor="#A9AEB8"
            accessibilityLabel="文本情感"
          />
          <Text style={styles.hint}>对应接口 emoText：留空由服务端自动推断。</Text>
        </View>
      ) : null}

      {/* 试听：用当前语气 TTS 参数合成固定示例文本 */}
      <PreviewButton
        previewing={previewing}
        error={previewError}
        onPress={onPreview}
      />
    </View>
  );
}

export default EmotionTtsForm;
