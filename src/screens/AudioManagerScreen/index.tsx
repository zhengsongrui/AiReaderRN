/**
 * 音频管理页
 *
 * - 入口：阅读页「更多」面板的「音频下载」与设置页「缓存管理」的书目行。
 * - 顶部：下载引擎选择、已下载句数与占用、全部暂停 / 全部继续 / 终止下载。
 * - 右上角：批量选择（进入后变成「返回」，点击退出并清空勾选）；批量模式只保留「下载所选」「删除所选」。
 * - 列表：章节行显示进度与下载本章 / 删除本章；展开后按句给出下载 / 试听 / 重新生成 / 删除等操作。
 * - 本文件只做布局与组件拼装，数据与操作都在 useAudioManager。
 */

import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PauseIcon, PlayIcon } from '../../components/ActionIcon';
import type { RootStackParamList } from '../../navigation/types/navigation.types';
import { DOWNLOAD_ENGINE_OPTIONS } from '../../services/common/listenSettings.constants';
import { formatFileSize } from '../../services/shelf/formatFileSize';
import type { ParsedChapterSpan } from '../../types/parse.types';
import { useAudioManager } from './hooks/useAudioManager';
import AudioChapterItem from './modules/AudioChapterItem';
import Checkbox from './modules/Checkbox';
import { PAGE_COLORS, styles } from './styles';

/** 音频管理页：下载引擎选择、队列控制、章节 / 句子下载管理 */
function AudioManagerScreen() {
  // 安全区插值：顶栏避让状态栏 / 刘海
  const insets = useSafeAreaInsets();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'AudioManager'>>();
  const book = route.params.book;

  const manager = useAudioManager(book);
  const {
    chapters,
    overview,
    chapterTotals,
    batchMode,
    enterBatchMode,
    exitBatchMode,
    selectedChapters,
    selectedSentences,
    previewingKey,
    downloadEngineId,
    changeDownloadEngine,
    queueCounts,
    downloadedByChapter,
    getSentenceView,
    requestChapterTotal,
    isChapterSelected,
    isSentenceSelected,
    actions,
  } = manager;

  /** 章节是否全部已勾选：全选按钮文案用 */
  const allSelected =
    (chapters?.length ?? 0) > 0 &&
    (chapters ?? []).every(chapter => isChapterSelected(chapter.start));

  /** 单个章节行：把页面状态组装成行属性 */
  const renderChapter = ({ item }: { item: ParsedChapterSpan }) => (
    <AudioChapterItem
      chapter={item}
      downloaded={downloadedByChapter.get(item.start) ?? 0}
      total={chapterTotals[item.start] ?? null}
      expanded={manager.expandedStart === item.start}
      layout={manager.expandedStart === item.start ? manager.expandedLayout : null}
      batchMode={batchMode}
      chapterSelected={isChapterSelected(item.start)}
      isSentenceSelected={isSentenceSelected}
      getSentenceView={getSentenceView}
      previewingKey={previewingKey}
      onNeedTotal={requestChapterTotal}
      actions={actions}
    />
  );

  return (
    <View style={styles.screen}>
      {/* 顶栏：左侧返回，中间标题，右侧「批量选择 / 返回」 */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          hitSlop={8}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="返回"
        >
          <Text style={styles.headerBack}>‹ 返回</Text>
        </Pressable>
        <Text style={styles.headerTitle}>音频下载</Text>
        <Pressable
          hitSlop={8}
          onPress={batchMode ? exitBatchMode : enterBatchMode}
          accessibilityRole="button"
          accessibilityLabel={batchMode ? '退出批量选择' : '批量选择'}
        >
          <Text style={styles.headerAction}>
            {batchMode ? '取消' : '批量选择'}
          </Text>
        </Pressable>
      </View>

      {/* 顶部汇总区：下载引擎、已下载句数与占用、队列控制 / 批量操作 */}
      <View style={styles.summary}>
        {/* 下载引擎：只影响之后的下载与重新生成，已下载文件不变 */}
        <View style={styles.engineRow}>
          <Text style={styles.engineLabel}>下载引擎</Text>
          <View style={styles.engineOptions}>
            {DOWNLOAD_ENGINE_OPTIONS.map(option => {
              const selected = option.id === downloadEngineId;
              return (
                <Pressable
                  key={option.id}
                  style={[
                    styles.engineOption,
                    selected && styles.engineOptionSelected,
                  ]}
                  onPress={() => changeDownloadEngine(option.id)}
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

        <Text style={styles.summaryText}>
          {`已下载 ${overview?.downloaded ?? 0} 句 · 占用 ${formatFileSize(
            overview?.totalSize ?? 0,
          )}`}
        </Text>
        <Text style={styles.queueText}>
          {`队列：下载中 ${queueCounts.downloading} · 排队 ${queueCounts.queued} · 已暂停 ${queueCounts.paused} · 失败 ${queueCounts.failed}`}
        </Text>

        {batchMode ? (
          <View style={styles.batchRow}>
            <Pressable
              hitSlop={6}
              style={styles.selectAll}
              onPress={actions.toggleSelectAll}
              accessibilityRole="button"
              accessibilityLabel={allSelected ? '取消全选' : '全选'}
            >
              <Checkbox checked={allSelected} />
              <Text style={styles.selectAllText}>
                {allSelected ? '取消全选' : '全选'}
              </Text>
            </Pressable>
            <Text style={styles.selectedText}>
              {`已选 ${selectedChapters.length} 章 / ${selectedSentences.length} 句`}
            </Text>
            <View style={styles.batchActions}>
              <Pressable
                style={styles.primaryButton}
                onPress={actions.downloadSelected}
                accessibilityRole="button"
                accessibilityLabel="下载所选"
              >
                <Text style={styles.primaryButtonText}>下载所选</Text>
              </Pressable>
              <Pressable
                style={styles.dangerButton}
                onPress={actions.deleteSelected}
                accessibilityRole="button"
                accessibilityLabel="删除所选"
              >
                <Text style={styles.dangerButtonText}>删除所选</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.controlRow}>
            <Pressable
              style={styles.controlButton}
              onPress={actions.pauseAll}
              accessibilityRole="button"
              accessibilityLabel="全部暂停"
            >
              <View style={styles.controlButtonContent}>
                <PauseIcon size={14} color={PAGE_COLORS.TEXT} />
                <Text style={styles.controlText}>全部暂停</Text>
              </View>
            </Pressable>
            <Pressable
              style={styles.controlButton}
              onPress={actions.resumeAll}
              accessibilityRole="button"
              accessibilityLabel="全部继续"
            >
              <View style={styles.controlButtonContent}>
                <PlayIcon size={14} color={PAGE_COLORS.TEXT} />
                <Text style={styles.controlText}>全部继续</Text>
              </View>
            </Pressable>
            <Pressable
              style={styles.controlButton}
              onPress={actions.abortAll}
              accessibilityRole="button"
              accessibilityLabel="终止下载"
            >
              <Text style={styles.controlDanger}>终止下载</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* 章节列表：未下载也展示章节行与下载本章按钮 */}
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.listContent}
        data={chapters ?? []}
        keyExtractor={chapter => String(chapter.start)}
        renderItem={renderChapter}
        ItemSeparatorComponent={ChapterSeparator}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              {chapters === null
                ? '章节加载中…'
                : '章节尚未解析完成，请先在阅读页打开本书'}
            </Text>
          </View>
        }
      />
    </View>
  );
}

/** 章节间分隔线：模块级稳定引用，供 FlatList ItemSeparatorComponent 使用 */
function ChapterSeparator() {
  return <View style={styles.separator} />;
}

export default AudioManagerScreen;
