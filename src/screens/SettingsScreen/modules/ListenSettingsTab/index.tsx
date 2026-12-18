/**
 * 听书设置 tab
 *
 * - 选择当前听书 TTS 引擎；下方展示当前引擎的参数区。
 * - 系统语音保持原有行为；CloneTTS 提供地址 / 音色 / 语速 / 预取句数设置。
 * - 后续新增 indextts 时，在此追加参数表单分支即可。
 */

import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import TtsSpeedStepper from '../../../../components/TtsSpeedStepper';
import { useListenSettings } from '../../../../hooks/useListenSettings';
import {
  DEFAULT_CLONE_BASE_URL,
  TTS_ENGINE_OPTIONS,
  TTS_PREFETCH_MAX,
  TTS_PREFETCH_MIN,
  TTS_PREFETCH_STEP,
  clampTtsPrefetchCount,
  formatTtsPrefetchCount,
  updateListenSettings,
} from '../../../../services/common/listenSettings';
import type { CloneTtsVoice } from '../../../../types/tts.types';
import { styles } from './styles';

/** 音色列表加载状态 */
type VoicesState = 'loading' | 'ready' | 'error';

/** 解析 /api/voices 返回：过滤非法项并映射为统一结构 */
function parseVoices(data: unknown): CloneTtsVoice[] {
  if (!Array.isArray(data)) {
    return [];
  }
  return data
    .filter(
      (item): item is Record<string, unknown> =>
        !!item &&
        typeof item === 'object' &&
        typeof (item as { alias?: unknown }).alias === 'string',
    )
    .map(item => ({
      id: String(item.id ?? ''),
      name: String(item.name ?? item.alias),
      alias: String(item.alias),
      numSteps: Number(item.numSteps) || 0,
    }));
}

/** CloneTTS 参数表单属性 */
type CloneTtsFormProps = {
  /** 已保存的服务地址 */
  baseUrl: string;
  /** 已保存的音色别名，空串为默认音色 */
  voice: string;
  /** 已保存的语速档位 */
  speed: number;
  /** 已保存的预取句数，0 表示关闭预取 */
  prefetchCount: number;
};

/** CloneTTS 参数表单：服务地址 + 音色列表 + 语速 + 预取句数 */
function CloneTtsForm({
  baseUrl,
  voice,
  speed,
  prefetchCount,
}: CloneTtsFormProps) {
  /** 地址输入框本地值：失焦才提交，避免逐字符写库 */
  const [baseUrlInput, setBaseUrlInput] = useState(baseUrl);
  /** 远端音色列表 */
  const [voices, setVoices] = useState<CloneTtsVoice[]>([]);
  /** 音色列表加载状态 */
  const [voicesState, setVoicesState] = useState<VoicesState>('loading');
  /** 规整后的预取句数：边界判断与步进计算统一使用，避免脏数据时第一次点击无效 */
  const safePrefetchCount = clampTtsPrefetchCount(prefetchCount);

  // 外部设置变化（首次读库 / 其它入口修改）时同步输入框
  useEffect(() => {
    setBaseUrlInput(baseUrl);
  }, [baseUrl]);

  // 服务地址变化时获取音色列表；卸载或地址变化时忽略旧请求结果
  useEffect(() => {
    let active = true;
    setVoicesState('loading');
    fetch(`${baseUrl}/api/voices`)
      .then(response => {
        if (!response.ok) {
          throw new Error('获取音色列表失败');
        }
        return response.json();
      })
      .then((data: unknown) => {
        if (!active) {
          return;
        }
        setVoices(parseVoices(data));
        setVoicesState('ready');
      })
      .catch(() => {
        if (!active) {
          return;
        }
        setVoices([]);
        setVoicesState('error');
      });
    return () => {
      active = false;
    };
  }, [baseUrl]);

  /** 失焦提交服务地址：去空白与末尾斜杠，空值回落默认地址 */
  const commitBaseUrl = () => {
    const trimmed = baseUrlInput.trim().replace(/\/+$/, '');
    const next = trimmed || DEFAULT_CLONE_BASE_URL;
    updateListenSettings({ cloneBaseUrl: next });
    setBaseUrlInput(next);
  };

  return (
    <View>
      {/* 服务地址：失焦提交 */}
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>服务地址</Text>
        <TextInput
          style={styles.input}
          value={baseUrlInput}
          onChangeText={setBaseUrlInput}
          onBlur={commitBaseUrl}
          onSubmitEditing={commitBaseUrl}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder={DEFAULT_CLONE_BASE_URL}
          placeholderTextColor="#A9AEB8"
          accessibilityLabel="CloneTTS 服务地址"
        />
      </View>

      {/* 音色：从 /api/voices 获取，选项包含默认音色 */}
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>音色</Text>
        {voicesState === 'loading' ? (
          <Text style={styles.hint}>正在获取音色列表…</Text>
        ) : null}
        {voicesState === 'error' ? (
          <Text style={styles.errorHint}>
            音色列表获取失败，请检查服务地址与 CloneTTS 服务是否开启
          </Text>
        ) : null}
        {voicesState === 'ready' && voices.length === 0 ? (
          <Text style={styles.hint}>服务未返回音色，使用默认音色。</Text>
        ) : null}
        <View style={styles.voiceList}>
          {/* 默认音色：不传 voice 参数，由 CloneTTS 当前音色兜底 */}
          <Pressable
            style={[
              styles.voiceOption,
              voice === '' && styles.voiceOptionSelected,
            ]}
            onPress={() => updateListenSettings({ cloneVoice: '' })}
            accessibilityRole="button"
            accessibilityLabel="默认音色"
            accessibilityState={{ selected: voice === '' }}
          >
            <Text
              style={[
                styles.voiceName,
                voice === '' && styles.voiceNameSelected,
              ]}
            >
              默认音色
            </Text>
          </Pressable>
          {voices.map(item => {
            const selected = voice === item.alias;
            return (
              <Pressable
                key={item.id || item.alias}
                style={[
                  styles.voiceOption,
                  selected && styles.voiceOptionSelected,
                ]}
                onPress={() => updateListenSettings({ cloneVoice: item.alias })}
                accessibilityRole="button"
                accessibilityLabel={`${item.name} ${item.alias}`}
                accessibilityState={{ selected }}
              >
                <Text
                  style={[
                    styles.voiceName,
                    selected && styles.voiceNameSelected,
                  ]}
                >
                  {item.name}
                </Text>
                <Text style={styles.voiceMeta}>
                  {item.alias} · 精度{item.numSteps} 
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* 语速：与暂停弹窗共用同一档位控件 */}
      <TtsSpeedStepper
        speed={speed}
        onChange={next => updateListenSettings({ cloneSpeed: next })}
      />

      {/* 预取句数：提前合成后续句子的数量，0 表示关闭 */}
      <View style={styles.stepperRow}>
        <Text style={styles.stepperLabel}>预取句数</Text>
        <View style={styles.stepper}>
          <Pressable
            style={[
              styles.stepButton,
              safePrefetchCount <= TTS_PREFETCH_MIN &&
                styles.stepButtonDisabled,
            ]}
            onPress={() =>
              updateListenSettings({
                clonePrefetchCount: clampTtsPrefetchCount(
                  safePrefetchCount - TTS_PREFETCH_STEP,
                ),
              })
            }
            disabled={safePrefetchCount <= TTS_PREFETCH_MIN}
            accessibilityRole="button"
            accessibilityLabel="减少预取句数"
          >
            <Text style={styles.stepText}>−</Text>
          </Pressable>
          <Text style={styles.stepperValue}>
            {formatTtsPrefetchCount(safePrefetchCount)}
          </Text>
          <Pressable
            style={[
              styles.stepButton,
              safePrefetchCount >= TTS_PREFETCH_MAX &&
                styles.stepButtonDisabled,
            ]}
            onPress={() =>
              updateListenSettings({
                clonePrefetchCount: clampTtsPrefetchCount(
                  safePrefetchCount + TTS_PREFETCH_STEP,
                ),
              })
            }
            disabled={safePrefetchCount >= TTS_PREFETCH_MAX}
            accessibilityRole="button"
            accessibilityLabel="增加预取句数"
          >
            <Text style={styles.stepText}>+</Text>
          </Pressable>
        </View>
      </View>
      <Text style={styles.hint}>提前合成后续句子可减少句间等待，0 为关闭。</Text>
    </View>
  );
}

/** 听书设置 tab 内容 */
function ListenSettingsTab() {
  const { settings, setEngine } = useListenSettings();
  // 当前引擎展示名：用作参数区标题
  const engineLabel =
    TTS_ENGINE_OPTIONS.find(option => option.id === settings.engineId)?.label ??
    settings.engineId;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* 当前 TTS 引擎选择 */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>当前听书引擎</Text>
        <View style={styles.engineOptions}>
          {TTS_ENGINE_OPTIONS.map(option => {
            const selected = settings.engineId === option.id;
            return (
              <Pressable
                key={option.id}
                style={[
                  styles.engineOption,
                  selected && styles.engineOptionSelected,
                ]}
                onPress={() => setEngine(option.id)}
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

      {/* 当前引擎参数区：系统语音保持原样，CloneTTS 展示表单，后续在此追加引擎分支 */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{engineLabel} 参数</Text>
        {settings.engineId === 'system' ? (
          <Text style={styles.hint}>系统语音保持原有行为，无需额外设置。</Text>
        ) : (
          <CloneTtsForm
            baseUrl={settings.cloneBaseUrl}
            voice={settings.cloneVoice}
            speed={settings.cloneSpeed}
            prefetchCount={settings.clonePrefetchCount}
          />
        )}
      </View>
    </ScrollView>
  );
}

export default ListenSettingsTab;
