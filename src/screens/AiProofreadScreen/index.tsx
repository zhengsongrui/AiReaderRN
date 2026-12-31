/**
 * AI 精校页
 *
 * - 入口：设置页「精校设置」tab 的「进入 AI 精校」按钮；书架条目菜单的「AI精校」（会预选该书）。
 * - 四个区块：模型选择与接口测试 / 书籍选择 / 任务进度（开始 · 停止）/ 精校结果（下载并导入书架）。
 * - 配置来自 proofreadConfigStore（服务地址 / 模型列表 / 选中模型 / clientId），跨页面共享；
 *   任务与结果列表是本页一次性状态，分别由 useProofreadJob / useProofreadFiles / useProofreadBooks 持有。
 */

import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useProofreadConfig } from '../../hooks/useProofreadConfig';
import type { RootStackParamList } from '../../navigation/types/navigation.types';
import { selectProofreadModel } from '../../services/proofread/proofreadConfigStore';
import type { ProofreadFileItem } from '../../services/proofread/types/proofread.types';
import { useProofreadBooks } from './hooks/useProofreadBooks';
import { useProofreadFiles } from './hooks/useProofreadFiles';
import { useProofreadJob } from './hooks/useProofreadJob';
import BookPicker from './modules/BookPicker';
import JobProgress from './modules/JobProgress';
import ModelPicker from './modules/ModelPicker';
import ResultFileList from './modules/ResultFileList';
import { styles } from './styles';

/** AI 精校页：模型测试 + 选书 + 开始 / 停止 + 结果下载导入 */
function AiProofreadScreen() {
  // 顶部安全区：避让状态栏 / 刘海
  const insets = useSafeAreaInsets();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'AiProofread'>>();

  // 精校配置（服务地址 / 模型 / 选中模型 / clientId）
  const config = useProofreadConfig();
  // 书籍选择：路由带入的书作为初始选中项
  const books = useProofreadBooks(route.params?.book);
  // 结果列表：配置就绪后自动拉取，任务完成时由 job 回调刷新
  const files = useProofreadFiles({
    serviceBaseUrl: config.serviceBaseUrl,
    clientId: config.clientId,
    loaded: config.loaded,
  });
  // 任务：开始 / 停止 / 测试 + 进度轮询
  const job = useProofreadJob({
    serviceBaseUrl: config.serviceBaseUrl,
    clientId: config.clientId,
    loaded: config.loaded,
    onDone: () => {
      files.refresh().catch(() => {});
    },
  });

  // 当前选中的模型：未选或模型已被删除时为 null
  const selectedModel =
    config.models.find(model => model.id === config.selectedModelId) ?? null;
  // 任务进行中：禁止换模型、换书与重复测试
  const jobRunning = job.snapshot?.status === 'running';

  /** 切换模型：写库并持久化，失败给出提示 */
  const handleSelectModel = (id: number) => {
    selectProofreadModel(id).catch(error => {
      Alert.alert(
        '切换模型失败',
        error instanceof Error && error.message
          ? error.message
          : '请稍后重试',
      );
    });
  };

  /** 测试接口连通性：用选中模型跑一次样本任务（内部已捕获全部异常） */
  const handleTest = () => {
    if (selectedModel) {
      job.testModel(selectedModel);
    }
  };

  /** 开始精校：需要已选模型与已选书 */
  const handleStart = () => {
    if (!selectedModel || !books.selectedBook) {
      return;
    }
    job.start(books.selectedBook, selectedModel);
  };

  /** 停止精校 */
  const handleStop = () => {
    job.stop();
  };

  /** 刷新结果列表 */
  const handleRefresh = () => {
    files.refresh();
  };

  /** 下载一条结果并导入书架 */
  const handleImport = (file: ProofreadFileItem) => {
    files.importFile(file);
  };

  /** 跳设置页精校设置 tab（未配置模型时的入口） */
  const handleOpenSettings = () => {
    navigation.navigate('Settings', { tab: 'proofread' });
  };

  return (
    <View style={styles.screen}>
      {/* 顶栏：左侧返回，中间标题，右侧对称占位保证标题居中 */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          hitSlop={8}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="返回"
        >
          <Text style={styles.back}>返回</Text>
        </Pressable>
        <Text style={styles.title}>AI 精校</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* 内容区：模型 / 书籍 / 进度 / 结果 */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <ModelPicker
          models={config.models}
          selectedId={config.selectedModelId}
          onSelect={handleSelectModel}
          onTest={handleTest}
          onOpenSettings={handleOpenSettings}
          testing={job.testing}
          jobRunning={jobRunning}
          notice={job.testNotice}
        />

        <BookPicker
          books={books.books}
          selectedId={books.selectedId}
          onSelect={books.selectBook}
          jobRunning={jobRunning}
        />

        <JobProgress
          snapshot={job.snapshot}
          starting={job.starting}
          stopping={job.stopping}
          canStart={selectedModel !== null && books.selectedBook !== null}
          notice={job.jobNotice}
          onStart={handleStart}
          onStop={handleStop}
        />

        <ResultFileList
          files={files.files}
          error={files.error}
          refreshing={files.refreshing}
          importingJobId={files.importingJobId}
          onRefresh={handleRefresh}
          onImport={handleImport}
        />
      </ScrollView>
    </View>
  );
}

export default AiProofreadScreen;
