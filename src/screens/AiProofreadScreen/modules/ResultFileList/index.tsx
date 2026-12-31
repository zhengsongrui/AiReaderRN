/**
 * AI 精校页 · 结果文件区
 *
 * - 展示该客户端已精校完成的结果（服务端留存 7 天），含原文件名、大小与剩余天数。
 * - 每条结果提供「下载并导入书架」按钮；导入中禁用该行防重复点击。
 */

import { Pressable, Text, View } from 'react-native';

import { formatFileSize } from '../../../../services/shelf/formatFileSize';
import type { ProofreadFileItem } from '../../../../services/proofread/types/proofread.types';
import { styles } from './styles';

/** 一天的毫秒数：用于把过期时间换算成剩余天数 */
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 把过期时间换算成「剩余 N 天」文案。
 * @param expiresAt 过期时间（毫秒时间戳）
 */
function describeRemainDays(expiresAt: number): string {
  const remain = Math.max(0, expiresAt - Date.now());
  return `剩余 ${Math.ceil(remain / DAY_MS)} 天`;
}

/** 结果文件区属性 */
type ResultFileListProps = {
  /** 结果列表；null 表示尚未拉到过 */
  files: ProofreadFileItem[] | null;
  /** 拉取失败文案 */
  error: string | null;
  /** 正在刷新列表 */
  refreshing: boolean;
  /** 正在导入的 jobId：禁用该行按钮 */
  importingJobId: string | null;
  /** 刷新列表 */
  onRefresh: () => void;
  /** 下载并导入某条结果 */
  onImport: (file: ProofreadFileItem) => void;
};

/** 结果文件区：标题 + 刷新按钮 + 结果列表 */
function ResultFileList({
  files,
  error,
  refreshing,
  importingJobId,
  onRefresh,
  onImport,
}: ResultFileListProps) {
  return (
    <View style={styles.section}>
      {/* 标题行：左侧标题 + 右侧刷新 */}
      <View style={styles.header}>
        <Text style={styles.title}>精校结果</Text>
        <Pressable
          style={[styles.refreshButton, refreshing && styles.buttonDisabled]}
          onPress={onRefresh}
          disabled={refreshing}
          accessibilityRole="button"
          accessibilityLabel="刷新精校结果"
        >
          <Text style={styles.refreshButtonText}>
            {refreshing ? '刷新中…' : '刷新'}
          </Text>
        </Pressable>
      </View>

      {error ? <Text style={styles.errorHint}>{error}</Text> : null}

      {files === null ? (
        <Text style={styles.hint}>正在读取精校结果…</Text>
      ) : files.length === 0 ? (
        <Text style={styles.hint}>还没有精校结果，完成后会出现在这里</Text>
      ) : (
        files.map(file => {
          const importing = importingJobId === file.jobId;
          // 其他行正在导入时不能并发导入
          const disabled = importingJobId !== null;
          return (
            <View key={file.jobId} style={styles.fileRow}>
              <View style={styles.fileInfo}>
                <Text style={styles.fileName} numberOfLines={1}>
                  {file.filename || '未命名.txt'}
                </Text>
                <Text style={styles.fileMeta}>
                  {formatFileSize(file.size)} · {describeRemainDays(file.expiresAt)}
                </Text>
              </View>
              <Pressable
                style={[styles.importButton, disabled && styles.buttonDisabled]}
                onPress={() => onImport(file)}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityLabel="下载并导入书架"
              >
                <Text style={styles.importButtonText}>
                  {importing ? '导入中…' : '下载并导入书架'}
                </Text>
              </Pressable>
            </View>
          );
        })
      )}
    </View>
  );
}

export default ResultFileList;
