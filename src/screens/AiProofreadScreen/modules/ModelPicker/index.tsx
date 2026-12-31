/**
 * AI 精校页 · 模型选择区
 *
 * - 单选已配置的模型；选中后由页面写库并持久化上次选择。
 * - 「测试」按钮测试精校接口连通性，结果以一行文案展示。
 * - 未配置模型时给出「去精校设置」入口。
 */

import { Pressable, Text, View } from 'react-native';

import type { ProofreadModel } from '../../../../services/proofread/types/proofread.types';
import type { ProofreadNotice } from '../../types/proofread.types';
import { styles } from './styles';

/** 模型选择区属性 */
type ModelPickerProps = {
  /** 已配置的模型列表 */
  models: ProofreadModel[];
  /** 当前选中的模型 id；0 表示未选 */
  selectedId: number;
  /** 选中某个模型 */
  onSelect: (id: number) => void;
  /** 点击「测试」 */
  onTest: () => void;
  /** 未配置模型时跳精校设置 */
  onOpenSettings: () => void;
  /** 正在测试：按钮显示测试中并禁用 */
  testing: boolean;
  /** 精校任务进行中：禁止切换模型与重复测试 */
  jobRunning: boolean;
  /** 测试结果提示 */
  notice: ProofreadNotice | null;
};

/** 模型选择区：标题 + 测试按钮 + 模型单选列表 + 测试结果 */
function ModelPicker({
  models,
  selectedId,
  onSelect,
  onTest,
  onOpenSettings,
  testing,
  jobRunning,
  notice,
}: ModelPickerProps) {
  // 任务进行中或正在测试时都不能再点测试
  const testDisabled = testing || jobRunning;

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.title}>AI 模型</Text>
        {models.length > 0 ? (
          <Pressable
            style={[styles.testButton, testDisabled && styles.buttonDisabled]}
            onPress={onTest}
            disabled={testDisabled}
            accessibilityRole="button"
            accessibilityLabel="测试精校接口"
          >
            <Text style={styles.testButtonText}>
              {testing ? '测试中…' : '测试'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {models.length === 0 ? (
        <View>
          <Text style={styles.hint}>还没有配置 AI 模型，添加后才能发起精校</Text>
          <Pressable
            style={styles.linkButton}
            onPress={onOpenSettings}
            accessibilityRole="button"
            accessibilityLabel="去精校设置"
          >
            <Text style={styles.linkButtonText}>去精校设置</Text>
          </Pressable>
        </View>
      ) : (
        models.map(model => {
          const selected = model.id === selectedId;
          return (
            <Pressable
              key={model.id}
              style={[styles.modelRow, selected && styles.modelRowSelected]}
              onPress={() => onSelect(model.id)}
              disabled={jobRunning}
              accessibilityRole="button"
              accessibilityLabel={`选择模型 ${model.modelName}`}
              accessibilityState={{ selected }}
            >
              <View style={styles.modelInfo}>
                <Text
                  style={[styles.modelName, selected && styles.modelNameSelected]}
                  numberOfLines={1}
                >
                  {model.modelName}
                </Text>
                <Text style={styles.modelUrl} numberOfLines={1}>
                  {model.baseUrl}
                </Text>
              </View>
              {selected ? <Text style={styles.selectedMark}>已选</Text> : null}
            </Pressable>
          );
        })
      )}

      {/* 测试结果：成功绿色，失败红色 */}
      {notice ? (
        <Text style={notice.ok ? styles.okHint : styles.errorHint}>
          {notice.text}
        </Text>
      ) : null}
    </View>
  );
}

export default ModelPicker;
