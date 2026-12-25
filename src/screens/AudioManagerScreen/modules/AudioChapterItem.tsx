/**
 * 音频管理页 · 章节行
 *
 * - 收起时只显示标题、下载进度与（非批量模式）下载本章 / 删除本章按钮。
 * - 展开时按句列出操作：按状态给下载 / 试听 / 重新生成 / 删除 / 重试 / 继续 / 取消。
 * - 批量模式下章节与句子改为勾选框，单句与本章动作隐藏。
 * - 只做展示与向上抛动作，数据与状态都在 useAudioManager。
 */

import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';

import {
  DeleteIcon,
  DownloadIcon,
  ExpandIcon,
  PauseIcon,
  PlayIcon,
  ReloadIcon,
} from '../../../components/ActionIcon';
import { PAGE_COLORS, styles } from '../styles';
import type { AudioChapterItemProps } from '../types/audioManager.types';
import Checkbox from './Checkbox';

/** 单句动作区：按状态给出对应按钮；批量模式换成勾选框 */
function AudioChapterItem({
  chapter,
  downloaded,
  total,
  expanded,
  layout,
  batchMode,
  chapterSelected,
  isSentenceSelected,
  getSentenceView,
  previewingKey,
  onNeedTotal,
  actions,
}: AudioChapterItemProps) {
  // 章节行渲染即按需请求计算总句数：页面内串行排版，不阻塞列表
  useEffect(() => {
    onNeedTotal(chapter);
  }, [chapter, onNeedTotal]);

  /** 进度文案：总句数未算出时只显示已下载句数 */
  const progressText =
    total === null ? `已下载 ${downloaded} 句` : `${downloaded} / ${total}`;
  /** 进度条比例：总句数未算出时显示 0 */
  const ratio = total !== null && total > 0 ? downloaded / total : 0;

  /** 句子右侧动作区 */
  const renderSentenceActions = (sentenceIndex: number) => {
    if (batchMode) {
      const checked =
        chapterSelected || isSentenceSelected(chapter.start, sentenceIndex);
      return (
        <Pressable
          hitSlop={6}
          disabled={chapterSelected}
          onPress={() => actions.toggleSentenceSelect(chapter, sentenceIndex)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked }}
          accessibilityLabel={`选择第 ${sentenceIndex + 1} 句`}
        >
          <Checkbox checked={checked} />
        </Pressable>
      );
    }

    const view = getSentenceView(chapter.start, sentenceIndex);

    if (view.status === 'downloaded') {
      const previewing =
        previewingKey === `${chapter.start}_${sentenceIndex}`;
      return (
        <View style={styles.actions}>
          <Pressable
            hitSlop={6}
            onPress={() => actions.previewSentence(chapter, sentenceIndex)}
            accessibilityRole="button"
            accessibilityLabel={previewing ? '停止试听' : '试听'}
          >
            {previewing ? (
              <PauseIcon size={14} color={PAGE_COLORS.PRIMARY_TEXT} />
            ) : (
              <PlayIcon size={14} color={PAGE_COLORS.PRIMARY_TEXT} />
            )}
          </Pressable>
          <Pressable
            hitSlop={6}
            onPress={() => actions.regenerateSentence(chapter, sentenceIndex)}
            accessibilityRole="button"
            accessibilityLabel="重新生成"
          >
            <ReloadIcon size={16} color={PAGE_COLORS.PRIMARY_TEXT} />
          </Pressable>
          <Pressable
            hitSlop={6}
            onPress={() => actions.deleteSentence(chapter, sentenceIndex)}
            accessibilityRole="button"
            accessibilityLabel="删除音频"
          >
            <DeleteIcon size={16} color={PAGE_COLORS.DANGER} />
          </Pressable>
        </View>
      );
    }

    if (view.status === 'queued') {
      return <Text style={styles.statusText}>排队中</Text>;
    }

    if (view.status === 'downloading') {
      return (
        <View style={styles.actions}>
          <Text style={styles.statusText}>
            {`下载中 ${Math.round(view.progress * 100)}%`}
          </Text>
          <Pressable
            hitSlop={6}
            onPress={() => actions.cancelSentence(chapter, sentenceIndex)}
            accessibilityRole="button"
            accessibilityLabel="取消下载"
          >
            <Text style={styles.actionDanger}>取消</Text>
          </Pressable>
        </View>
      );
    }

    if (view.status === 'paused') {
      return (
        <View style={styles.actions}>
          <Text style={styles.statusText}>已暂停</Text>
          <Pressable
            hitSlop={6}
            onPress={() => actions.resumeSentence(chapter, sentenceIndex)}
            accessibilityRole="button"
            accessibilityLabel="继续下载"
          >
            <Text style={styles.actionText}>继续</Text>
          </Pressable>
          <Pressable
            hitSlop={6}
            onPress={() => actions.cancelSentence(chapter, sentenceIndex)}
            accessibilityRole="button"
            accessibilityLabel="取消下载"
          >
            <Text style={styles.actionDanger}>取消</Text>
          </Pressable>
        </View>
      );
    }

    if (view.status === 'failed') {
      return (
        <View style={styles.actions}>
          <Text style={styles.statusText}>失败</Text>
          <Pressable
            hitSlop={6}
            onPress={() => actions.retrySentence(chapter, sentenceIndex)}
            accessibilityRole="button"
            accessibilityLabel="重试"
          >
            <Text style={styles.actionText}>重试</Text>
          </Pressable>
        </View>
      );
    }

    // 未下载：单个下载按钮
    return (
      <Pressable
        hitSlop={6}
        onPress={() => actions.downloadSentence(chapter, sentenceIndex)}
        accessibilityRole="button"
        accessibilityLabel="下载该句"
      >
        <DownloadIcon size={16} color={PAGE_COLORS.PRIMARY_TEXT} />
      </Pressable>
    );
  };

  /** 展开后的句子文本列表：排版未就绪时为 null */
  const sentences = layout
    ? layout.flatMap(paragraph => paragraph.sentences)
    : null;

  return (
    <View style={styles.chapterBlock}>
      <View style={styles.chapterRow}>
        {batchMode ? (
          <Pressable
            hitSlop={6}
            onPress={() => actions.toggleChapterSelect(chapter)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: chapterSelected }}
            accessibilityLabel={`选择${chapter.title}`}
          >
            <Checkbox checked={chapterSelected} />
          </Pressable>
        ) : null}

        <Pressable
          style={styles.chapterMain}
          onPress={() => actions.toggleExpand(chapter)}
          accessibilityRole="button"
          accessibilityLabel={`${expanded ? '收起' : '展开'}${chapter.title}`}
        >
          <View
            style={[
              styles.chapterArrow,
              expanded && styles.chapterArrowExpanded,
            ]}
          >
            <ExpandIcon size={12} color={PAGE_COLORS.TEXT_MUTED} />
          </View>
          <View style={styles.chapterInfo}>
            <Text style={styles.chapterTitle} numberOfLines={1}>
              {chapter.title}
            </Text>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.round(ratio * 100)}%` },
                ]}
              />
            </View>
          </View>
          <Text style={styles.progressText}>{progressText}</Text>
        </Pressable>

        {!batchMode ? (
          <View style={styles.actions}>
            <Pressable
              hitSlop={6}
              style={styles.actionWithIcon}
              onPress={() => actions.downloadChapter(chapter)}
              accessibilityRole="button"
              accessibilityLabel="下载本章"
            >
              <DownloadIcon size={12} color={PAGE_COLORS.PRIMARY_TEXT} />
              <Text style={styles.actionText}>下载本章</Text>
            </Pressable>
            <Pressable
              hitSlop={6}
              style={styles.actionWithIcon}
              onPress={() => actions.deleteChapter(chapter)}
              accessibilityRole="button"
              accessibilityLabel="删除本章"
            >
              <DeleteIcon size={12} color={PAGE_COLORS.DANGER} />
              <Text style={styles.actionDanger}>删除本章</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {expanded ? (
        <View style={styles.sentenceList}>
          {sentences === null ? (
            <Text style={styles.sentenceHint}>章节正文加载中…</Text>
          ) : sentences.length === 0 ? (
            <Text style={styles.sentenceHint}>本章没有可分句的正文</Text>
          ) : (
            sentences.map((text, sentenceIndex) => (
              <View key={sentenceIndex} style={styles.sentenceRow}>
                {batchMode ? null : (
                  <Text style={styles.sentenceIndex}>{sentenceIndex + 1}</Text>
                )}
                <Text style={styles.sentenceText} numberOfLines={1}>
                  {`「${text}」`}
                </Text>
                {renderSentenceActions(sentenceIndex)}
              </View>
            ))
          )}
        </View>
      ) : null}
    </View>
  );
}

export default AudioChapterItem;
