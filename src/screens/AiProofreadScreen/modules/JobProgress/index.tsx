/**
 * AI 精校页 · 任务进度区
 *
 * - 展示任务状态、百分比进度条、已完成块数与耗时。
 * - 「开始精校」与「停止」互斥：进行中只能停止，空闲时才能开始。
 * - done 时展示 AI 失败回退原文的块数（服务端返回的 failedChunks）。
 */

import { Pressable, Text, View } from 'react-native';
import type { DimensionValue } from 'react-native';

import type {
  ProofreadJobSnapshot,
  ProofreadJobStatus,
} from '../../../../services/proofread/types/proofread.types';
import type { ProofreadNotice } from '../../types/proofread.types';
import { styles } from './styles';

/** 任务状态中文名：与服务端 status 取值一一对应 */
const STATUS_LABELS: Record<ProofreadJobStatus, string> = {
  idle: '无任务',
  running: '精校中',
  done: '已完成',
  cancelled: '已中止',
  failed: '失败',
};

/** 任务进度区属性 */
type JobProgressProps = {
  /** 当前进度快照；null 表示尚无进度 */
  snapshot: ProofreadJobSnapshot | null;
  /** 正在提交开始请求 */
  starting: boolean;
  /** 正在提交停止请求 */
  stopping: boolean;
  /** 是否可以开始（已选模型 + 已选书） */
  canStart: boolean;
  /** 任务相关提示 */
  notice: ProofreadNotice | null;
  /** 点击「开始精校」 */
  onStart: () => void;
  /** 点击「停止」 */
  onStop: () => void;
};

/** 任务进度区：状态 + 进度条 + 开始 / 停止按钮 */
function JobProgress({
  snapshot,
  starting,
  stopping,
  canStart,
  notice,
  onStart,
  onStop,
}: JobProgressProps) {
  // 是否正在跑：决定「停止」按钮可用、切书 / 切模型禁用
  const running = snapshot?.status === 'running';
  // 百分比夹到 0~100，避免异常值把进度条撑出容器
  const percent = Math.min(100, Math.max(0, snapshot?.percent ?? 0));
  // 有进度且不是 idle 时才展示进度块
  const showProgress = snapshot !== null && snapshot.status !== 'idle';

  return (
    <View style={styles.section}>
      <Text style={styles.title}>精校进度</Text>

      {showProgress && snapshot ? (
        <View>
          {/* 状态行：左侧中文状态，右侧百分比 */}
          <View style={styles.statusRow}>
            <Text style={styles.statusText}>
              {STATUS_LABELS[snapshot.status]}
            </Text>
            <Text style={styles.percentText}>{percent}%</Text>
          </View>
          {/* 进度条：宽度按整数百分比推进 */}
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${percent}%` as DimensionValue },
              ]}
            />
          </View>
          <Text style={styles.detailText}>
            已完成 {snapshot.doneChunks} / {snapshot.totalChunks} 块 · 耗时{' '}
            {Math.round(snapshot.elapsedMs / 1000)} 秒
          </Text>
          {/* 完成时才有 failedChunks：AI 失败后回退原文的块数 */}
          {snapshot.status === 'done' &&
          typeof snapshot.failedChunks === 'number' ? (
            <Text style={styles.detailText}>
              AI 失败回退原文：{snapshot.failedChunks} 块
            </Text>
          ) : null}
        </View>
      ) : (
        <Text style={styles.hint}>选好模型与书籍后点击「开始精校」</Text>
      )}

      {/* 任务提示：成功绿色，失败红色 */}
      {notice ? (
        <Text style={notice.ok ? styles.okHint : styles.errorHint}>
          {notice.text}
        </Text>
      ) : null}

      {/* 操作按钮：开始与停止互斥 */}
      <View style={styles.actions}>
        <Pressable
          style={[
            styles.primaryButton,
            (!canStart || starting || running) && styles.buttonDisabled,
          ]}
          onPress={onStart}
          disabled={!canStart || starting || running}
          accessibilityRole="button"
          accessibilityLabel="开始精校"
        >
          <Text style={styles.primaryButtonText}>
            {starting ? '提交中…' : '开始精校'}
          </Text>
        </Pressable>
        <Pressable
          style={[
            styles.stopButton,
            (!running || stopping) && styles.buttonDisabled,
          ]}
          onPress={onStop}
          disabled={!running || stopping}
          accessibilityRole="button"
          accessibilityLabel="停止精校"
        >
          <Text style={styles.stopButtonText}>
            {stopping ? '停止中…' : '停止'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

export default JobProgress;
