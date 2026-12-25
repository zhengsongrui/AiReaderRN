/**
 * 设置页 · 缓存管理 tab
 *
 * - 只统计音频下载目录：按书展示占用空间与已下载句数，播放缓存自动清理、不在这里展示。
 * - 点击某本书进入该书音频管理页；「清空」与「全部清空」均二次确认。
 * - 书目点击时用 books/{bookKey}.txt 还原 ShelfBook，与阅读页入口共用同一个音频管理页。
 */

import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';

import type { RootStackParamList } from '../../../../navigation/types/navigation.types';
import { getAudioBookStats } from '../../../../db/audioDownloadRepo';
import {
  clearAllAudio,
  deleteBookAudio,
} from '../../../../services/audio/audioLibrary';
import { BOOKS_DIR } from '../../../../services/shelf/booksDir';
import { formatFileSize } from '../../../../services/shelf/formatFileSize';
import type { AudioBookStat } from '../../../../types/audio.types';
import type { ShelfBook } from '../../../../types/book.types';
import { styles } from './styles';

/** 由书籍键还原 ShelfBook：书籍键即 books 目录下文件名去 .txt */
function bookOf(bookKey: string): ShelfBook {
  return {
    id: `${BOOKS_DIR}/${bookKey}.txt`,
    name: bookKey,
    sizeText: '',
  };
}

/** 缓存管理 tab：按书展示已下载音频占用，支持清空单本 / 全部与进入音频管理页 */
function CacheManagerTab() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  /** 按书统计；null 表示还在读取 */
  const [stats, setStats] = useState<AudioBookStat[] | null>(null);

  /** 重新读取统计；读库失败按空列表展示 */
  const reload = useCallback(async () => {
    try {
      setStats(await getAudioBookStats());
    } catch {
      setStats([]);
    }
  }, []);

  // 进入 tab 时读取一次；删除操作完成后再次读取
  useEffect(() => {
    reload();
  }, [reload]);

  /** 全部已下载音频占用总字节数 */
  const totalSize = (stats ?? []).reduce(
    (total, stat) => total + stat.totalSize,
    0,
  );
  /** 是否没有任何已下载音频：空态与按钮禁用都用它 */
  const empty = stats !== null && stats.length === 0;

  /** 清空单本：二次确认后删除该书音频目录与记录 */
  const handleClearBook = (stat: AudioBookStat) => {
    Alert.alert(
      '清空本书音频',
      `确定删除「${stat.bookKey}」已下载的全部音频吗？`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '清空',
          style: 'destructive',
          onPress: () => {
            deleteBookAudio(bookOf(stat.bookKey).id)
              .then(reload)
              .catch(() => Alert.alert('清空失败', '请稍后重试'));
          },
        },
      ],
    );
  };

  /** 全部清空：二次确认后删除全部已下载音频 */
  const handleClearAll = () => {
    Alert.alert(
      '全部清空',
      `确定删除全部已下载音频（共 ${formatFileSize(totalSize)}）吗？`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '清空',
          style: 'destructive',
          onPress: () => {
            clearAllAudio()
              .then(reload)
              .catch(() => Alert.alert('清空失败', '请稍后重试'));
          },
        },
      ],
    );
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      {/* 汇总行：书数与总占用 + 全部清空 */}
      <View style={styles.summaryRow}>
        <Text style={styles.summaryText}>
          {`已下载音频 ${stats?.length ?? 0} 本书 · 共 ${formatFileSize(
            totalSize,
          )}`}
        </Text>
        <Pressable
          hitSlop={6}
          onPress={handleClearAll}
          disabled={empty}
          accessibilityRole="button"
          accessibilityLabel="全部清空"
        >
          <Text style={[styles.clearAll, empty && styles.clearAllDisabled]}>
            全部清空
          </Text>
        </Pressable>
      </View>

      {stats === null ? (
        <Text style={styles.hint}>加载中…</Text>
      ) : stats.length === 0 ? (
        <Text style={styles.hint}>暂无已下载音频</Text>
      ) : (
        <View style={styles.list}>
          {stats.map(stat => (
            <View key={stat.bookKey} style={styles.row}>
              <Pressable
                style={styles.rowMain}
                onPress={() =>
                  navigation.navigate('AudioManager', {
                    book: bookOf(stat.bookKey),
                  })
                }
                accessibilityRole="button"
                accessibilityLabel={`进入${stat.bookKey}的音频管理`}
              >
                <Text style={styles.bookName} numberOfLines={1}>
                  {stat.bookKey}
                </Text>
                <Text style={styles.bookMeta}>
                  {`${formatFileSize(stat.totalSize)} · ${stat.count} 句`}
                </Text>
              </Pressable>
              <Pressable
                hitSlop={6}
                onPress={() => handleClearBook(stat)}
                accessibilityRole="button"
                accessibilityLabel={`清空${stat.bookKey}的音频`}
              >
                <Text style={styles.clearBook}>清空</Text>
              </Pressable>
              <Text style={styles.arrow}>›</Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

export default CacheManagerTab;
