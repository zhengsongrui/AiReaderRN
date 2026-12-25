/**
 * 听书设置 tab
 *
 * - 选择当前听书 TTS 引擎；下方展示当前引擎的参数区。
 * - 系统语音保持原有行为；CloneTTS 与语气 TTS 各用独立引擎目录下的表单文件，参数改动即写库。
 * - 各引擎表单共享音色列表加载（common/useVoiceList）、公共展示组件（modules/）与试听按钮。
 * - 三种引擎的参数区都带一个「试听」按钮：用当前引擎与参数朗读固定示例文本。
 * - 后续新增引擎时，在此追加参数表单分支即可。
 */

import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { useListenSettings } from '../../../../hooks/useListenSettings';
import { TTS_ENGINE_OPTIONS } from '../../../../services/common/listenSettings.constants';
import {
  isTtsCancelled,
  speakText,
  stopTts,
} from '../../../../services/reader/tts/ttsClient';
import type { TtsEngineId } from '../../../../types/tts.types';
import CloneTtsForm from './clonetts/CloneTtsForm';
import EmotionTtsForm from './emotiontts/EmotionTtsForm';
import PreviewButton from './modules/PreviewButton';
import { styles } from './styles';

/** 试听示例文本：固定一句，便于试听时对比不同引擎、音色与语速 */
const PREVIEW_TEXT = '你好，这是一段试听。';

/** 听书设置 tab 内容 */
function ListenSettingsTab() {
  const { settings, setEngine } = useListenSettings();
  // 是否正在试听（含等待音频合成）：按钮据此显示「停止试听」
  const [previewing, setPreviewing] = useState(false);
  // 试听失败提示：重新试听或切换引擎时清空
  const [previewError, setPreviewError] = useState<string | null>(null);
  // 试听序号：再次点击 / 切引擎 / 卸载时自增，过期回调不再改状态
  const previewSeq = useRef(0);
  // 试听状态镜像：卸载清理与事件回调读取最新值，避免闭包读到旧状态
  const previewingRef = useRef(false);

  /** 同步更新试听状态与镜像 */
  const applyPreviewing = (next: boolean) => {
    previewingRef.current = next;
    setPreviewing(next);
  };

  // 离开设置页时停止试听，避免声音留在后台；未在试听则不动，避免影响阅读页朗读
  useEffect(
    () => () => {
      previewSeq.current += 1;
      if (previewingRef.current) {
        previewingRef.current = false;
        stopTts();
      }
    },
    [],
  );

  /** 点击试听：未试听时用当前引擎朗读示例文本；试听中再次点击立即停止 */
  const handlePreview = async () => {
    // 试听中再次点击：作废本次朗读回调并停止发声
    if (previewingRef.current) {
      previewSeq.current += 1;
      applyPreviewing(false);
      await stopTts();
      return;
    }
    setPreviewError(null);
    applyPreviewing(true);
    const mySeq = ++previewSeq.current;
    try {
      await speakText(PREVIEW_TEXT);
    } catch (error) {
      // 被停止 / 切引擎打断不算失败；其余（网络、引擎）展示提示
      if (mySeq === previewSeq.current && !isTtsCancelled(error)) {
        setPreviewError(
          error instanceof Error && error.message ? error.message : '试听失败',
        );
      }
    } finally {
      // 只有最新一次试听结束才复位，避免被顶替的旧回调把新试听状态清掉
      if (mySeq === previewSeq.current) {
        applyPreviewing(false);
      }
    }
  };

  /** 切换引擎：试听中的声音属于旧引擎，先停止再切换 */
  const handleSelectEngine = (engineId: TtsEngineId) => {
    if (previewingRef.current) {
      previewSeq.current += 1;
      applyPreviewing(false);
      setPreviewError(null);
      stopTts();
    }
    setEngine(engineId);
  };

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
                onPress={() => handleSelectEngine(option.id)}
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

      {/* 当前引擎参数区：系统语音保持原样，CloneTTS 与语气 TTS 各渲染自己的表单 */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{engineLabel} 参数</Text>
        {settings.engineId === 'system' && (
          <>
            <Text style={styles.hint}>系统语音保持原有行为，无需额外设置。</Text>
            {/* 试听：使用当前系统语音语速朗读示例文本 */}
            <PreviewButton
              previewing={previewing}
              error={previewError}
              onPress={handlePreview}
            />
          </>
        )}
        {settings.engineId === 'clonetts' && (
          <CloneTtsForm
            baseUrl={settings.cloneBaseUrl}
            voice={settings.cloneVoice}
            speed={settings.cloneSpeed}
            prefetchCount={settings.clonePrefetchCount}
            previewing={previewing}
            previewError={previewError}
            onPreview={handlePreview}
          />
        )}
        {settings.engineId === 'emotiontts' && (
          <EmotionTtsForm
            settings={settings}
            previewing={previewing}
            previewError={previewError}
            onPreview={handlePreview}
          />
        )}
        {settings.engineId === 'audiofile' && (
          <Text style={styles.hint}>
            直接播放音频下载页保存的文件，不支持语速与音色调整；当前句没有对应文件时会提示到「音频下载」页下载。
          </Text>
        )}
      </View>
    </ScrollView>
  );
}

export default ListenSettingsTab;
