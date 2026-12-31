/**
 * 精校设置 tab
 *
 * - 配置 AI 精校服务地址（默认 http://127.0.0.1:8999，真机填局域网 IP）。
 * - 自由配置多个 AI 模型：请求地址 / KEY / 模型名称；每个模型可编辑、可删除。
 * - 底部「进入 AI 精校」按钮跳 AI 精校页。
 * - 所有改动即时写库，写库成功后由 proofreadConfigStore 更新快照并回填界面。
 */

import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useProofreadConfig } from '../../../../hooks/useProofreadConfig';
import type { RootStackParamList } from '../../../../navigation/types/navigation.types';
import {
  addProofreadModel,
  editProofreadModel,
  removeProofreadModel,
  setProofreadServiceBaseUrl,
} from '../../../../services/proofread/proofreadConfigStore';
import type {
  ProofreadModel,
  ProofreadModelDraft,
} from '../../../../services/proofread/types/proofread.types';
import { styles } from './styles';

/** 新增模型的空草稿 */
const EMPTY_DRAFT: ProofreadModelDraft = {
  modelName: '',
  baseUrl: '',
  apiKey: '',
};

/** 模型表单状态：id 为 null 表示新增，否则为编辑中的模型 */
type ModelFormState = {
  id: number | null;
  draft: ProofreadModelDraft;
};

/** 精校设置 tab 内容 */
function ProofreadSettingsTab() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { serviceBaseUrl, models } = useProofreadConfig();

  // 服务地址输入值：store 快照变化（读库完成 / 保存成功）时回填
  const [serviceInput, setServiceInput] = useState(serviceBaseUrl);
  const [serviceError, setServiceError] = useState<string | null>(null);
  const [savingService, setSavingService] = useState(false);

  // 模型表单：null 表示表单关闭
  const [form, setForm] = useState<ModelFormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // 读库完成后把库内地址回填到输入框（保存成功后同样能同步为规整后的地址）
  useEffect(() => {
    setServiceInput(serviceBaseUrl);
  }, [serviceBaseUrl]);

  /** 保存服务地址：校验与规整在 store 内完成，失败给出可读文案 */
  const handleSaveService = async () => {
    setSavingService(true);
    try {
      await setProofreadServiceBaseUrl(serviceInput);
      setServiceError(null);
    } catch (error) {
      setServiceError(
        error instanceof Error && error.message
          ? error.message
          : '保存失败，请稍后重试',
      );
    } finally {
      setSavingService(false);
    }
  };

  /** 打开新增表单 */
  const handleOpenAdd = () => {
    setFormError(null);
    setForm({ id: null, draft: EMPTY_DRAFT });
  };

  /** 打开编辑表单：用当前模型配置填充 */
  const handleOpenEdit = (model: ProofreadModel) => {
    setFormError(null);
    setForm({
      id: model.id,
      draft: {
        modelName: model.modelName,
        baseUrl: model.baseUrl,
        apiKey: model.apiKey,
      },
    });
  };

  /** 更新草稿的某个字段 */
  const patchDraft = (patch: Partial<ProofreadModelDraft>) => {
    setForm(prev => (prev ? { ...prev, draft: { ...prev.draft, ...patch } } : prev));
  };

  /** 保存模型表单：新增或编辑，校验失败时展示 store 抛出的文案 */
  const handleSubmitForm = async () => {
    if (!form) {
      return;
    }
    setSubmitting(true);
    try {
      if (form.id === null) {
        await addProofreadModel(form.draft);
      } else {
        await editProofreadModel(form.id, form.draft);
      }
      setForm(null);
      setFormError(null);
    } catch (error) {
      setFormError(
        error instanceof Error && error.message
          ? error.message
          : '保存失败，请稍后重试',
      );
    } finally {
      setSubmitting(false);
    }
  };

  /** 删除模型：二次确认后写库 */
  const handleDeleteModel = (model: ProofreadModel) => {
    Alert.alert(model.modelName, '删除后该模型配置不可恢复', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          removeProofreadModel(model.id).catch(error => {
            Alert.alert(
              '删除失败',
              error instanceof Error && error.message
                ? error.message
                : '请稍后重试',
            );
          });
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* 精校服务地址：AI 精校接口的基础地址，所有模型共用 */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>AI 精校服务地址</Text>
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>服务地址</Text>
          <TextInput
            style={styles.input}
            value={serviceInput}
            onChangeText={setServiceInput}
            placeholder="http://127.0.0.1:8999"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <Text style={styles.hint}>
            默认 http://127.0.0.1:8999；真机需填运行精校服务的电脑局域网 IP
          </Text>
          {serviceError ? (
            <Text style={styles.errorHint}>{serviceError}</Text>
          ) : null}
        </View>
        <View style={styles.saveRow}>
          <Pressable
            style={[
              styles.primaryButton,
              savingService && styles.buttonDisabled,
            ]}
            onPress={handleSaveService}
            disabled={savingService}
            accessibilityRole="button"
            accessibilityLabel="保存服务地址"
          >
            <Text style={styles.primaryButtonText}>
              {savingService ? '保存中…' : '保存'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* AI 模型列表：每个模型即一组「请求地址 / KEY / 模型名称」 */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>AI 模型</Text>

        {models.length === 0 ? (
          <Text style={styles.hint}>
            还没有配置 AI 模型，添加后才能在 AI 精校页使用
          </Text>
        ) : (
          models.map(model => (
            <View key={model.id} style={styles.modelItem}>
              <View style={styles.modelInfo}>
                <Text style={styles.modelName} numberOfLines={1}>
                  {model.modelName}
                </Text>
                <Text style={styles.modelUrl} numberOfLines={1}>
                  {model.baseUrl}
                </Text>
                <Text style={styles.modelKey}>
                  {model.apiKey ? 'KEY 已设置' : 'KEY 未设置'}
                </Text>
              </View>
              <View style={styles.modelActions}>
                <Pressable
                  style={styles.ghostButton}
                  onPress={() => handleOpenEdit(model)}
                  accessibilityRole="button"
                  accessibilityLabel="编辑模型"
                >
                  <Text style={styles.ghostButtonText}>编辑</Text>
                </Pressable>
                <Pressable
                  style={styles.dangerButton}
                  onPress={() => handleDeleteModel(model)}
                  accessibilityRole="button"
                  accessibilityLabel="删除模型"
                >
                  <Text style={styles.dangerButtonText}>删除</Text>
                </Pressable>
              </View>
            </View>
          ))
        )}

        {/* 新增 / 编辑表单：同一时间只展开一个 */}
        {form ? (
          <View style={styles.form}>
            <Text style={styles.fieldLabel}>请求地址（X-AI-Base-URL）</Text>
            <TextInput
              style={styles.input}
              value={form.draft.baseUrl}
              onChangeText={baseUrl => patchDraft({ baseUrl })}
              placeholder="http://127.0.0.1:1234/v1"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
            <Text style={styles.fieldLabel}>KEY（X-AI-Key，可留空）</Text>
            <TextInput
              style={styles.input}
              value={form.draft.apiKey}
              onChangeText={apiKey => patchDraft({ apiKey })}
              placeholder="本地 LM Studio 可留空"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={styles.fieldLabel}>模型名称（X-AI-Model）</Text>
            <TextInput
              style={styles.input}
              value={form.draft.modelName}
              onChangeText={modelName => patchDraft({ modelName })}
              placeholder="qwen/qwen3-1.7b"
              autoCapitalize="none"
              autoCorrect={false}
            />
            {formError ? (
              <Text style={styles.errorHint}>{formError}</Text>
            ) : null}
            <View style={styles.formActions}>
              <Pressable
                style={styles.ghostButton}
                onPress={() => setForm(null)}
                disabled={submitting}
                accessibilityRole="button"
                accessibilityLabel="取消编辑模型"
              >
                <Text style={styles.ghostButtonText}>取消</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.primaryButton,
                  submitting && styles.buttonDisabled,
                ]}
                onPress={handleSubmitForm}
                disabled={submitting}
                accessibilityRole="button"
                accessibilityLabel="保存模型"
              >
                <Text style={styles.primaryButtonText}>
                  {submitting ? '保存中…' : '保存模型'}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <Pressable
            style={styles.addButton}
            onPress={handleOpenAdd}
            accessibilityRole="button"
            accessibilityLabel="添加模型"
          >
            <Text style={styles.addButtonText}>＋ 添加模型</Text>
          </Pressable>
        )}
      </View>

      {/* 进入 AI 精校页 */}
      <Pressable
        style={styles.enterButton}
        onPress={() => navigation.navigate('AiProofread')}
        accessibilityRole="button"
        accessibilityLabel="进入 AI 精校"
      >
        <Text style={styles.enterButtonText}>进入 AI 精校</Text>
      </Pressable>
    </ScrollView>
  );
}

export default ProofreadSettingsTab;
