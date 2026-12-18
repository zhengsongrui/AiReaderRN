/**
 * 阅读页 · 顶栏（返回 / 书名 / 设置入口 / 目录建立进度）
 *
 * - 只做展示与向上抛“返回 / 设置”，不持有任何阅读状态。
 * - 进度条仅在目录仍在建立（building）时显示，表示目录而非导入进度。
 * - 顶部 paddingTop 由父组件按安全区传入，避免状态栏 / 刘海遮挡。
 */

import { Pressable, Text, View, type DimensionValue } from 'react-native';

import type { ReaderHeaderProps } from '../../types/catalog.types';
import { styles } from './styles';

/** 顶栏：返回 + 书名，下方附目录建立进度条 */
function ReaderHeader({
  title,
  onBack,
  onSettings,
  building,
  percent,
  topInset,
}: ReaderHeaderProps) {
  return (
    <>
      <View style={[styles.header, { paddingTop: topInset + 8 }]}>
        <Pressable
          hitSlop={8}
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="返回书架"
        >
          <Text style={styles.back}>返回</Text>
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {/* 右侧设置入口：与左侧返回等宽，保持书名居中 */}
        <Pressable
          style={styles.settingsButton}
          hitSlop={8}
          onPress={onSettings}
          accessibilityRole="button"
          accessibilityLabel="设置"
        >
          <Text style={styles.settings}>⚙</Text>
        </Pressable>
      </View>

      {/* 目录建立进度：仅解析未结束时显示 */}
      {building ? (
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${percent}%` as DimensionValue },
            ]}
          />
        </View>
      ) : null}
    </>
  );
}

export default ReaderHeader;
