/**
 * 阅读页 · 左侧抽屉 · 书签 tab
 *
 * - 只展示本书书签并向上抛“跳转 / 删除”，不持有书签数据与跳转语义。
 * - 删除前二次确认放在本组件，确认后才把删除事件交给阅读页。
 */

import { Alert, FlatList, Pressable, Text, View } from 'react-native';

import type { BookmarkRecord } from '../../../../types/bookmark.types';
import type { BookmarksTabProps } from '../../types/readerDrawer.types';
import { styles } from './styles';

/** 列表底部留白：手势条已由抽屉底部 tab 栏避让，这里只留内容间距 */
const LIST_BOTTOM_PADDING = 24;

/** 书签 tab：书签空态 / 书签列表 */
function BookmarksTab({
  bookmarks,
  bookmarksReady,
  onSelectBookmark,
  onRemoveBookmark,
}: BookmarksTabProps) {
  /** 删除书签前二次确认：确认后才向上抛删除事件，避免误触 */
  const confirmRemoveBookmark = (bookmark: BookmarkRecord) => {
    Alert.alert('删除书签', bookmark.excerpt, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => onRemoveBookmark(bookmark),
      },
    ]);
  };

  return (
    <View style={styles.content}>
      {bookmarks.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>
            {bookmarksReady ? '暂无书签' : '正在读取书签'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={bookmarks}
          // 章起点 + 句序号唯一确定一条书签
          keyExtractor={item => `${item.chapterStart}:${item.sentenceIndex}`}
          renderItem={({ item }) => (
            <View style={styles.bookmarkRow}>
              <Pressable
                style={styles.bookmarkInfo}
                onPress={() => onSelectBookmark(item)}
                accessibilityRole="button"
                accessibilityLabel={`跳转到${item.chapterTitle}的书签`}
              >
                <Text style={styles.bookmarkTitle} numberOfLines={1}>
                  {item.chapterTitle}
                </Text>
                <Text style={styles.bookmarkExcerpt} numberOfLines={1}>
                  {item.excerpt}
                </Text>
              </Pressable>
              <Pressable
                style={styles.bookmarkDelete}
                onPress={() => confirmRemoveBookmark(item)}
                accessibilityRole="button"
                accessibilityLabel="删除书签"
              >
                <Text style={styles.bookmarkDeleteText}>删除</Text>
              </Pressable>
            </View>
          )}
          contentContainerStyle={{ paddingBottom: LIST_BOTTOM_PADDING }}
        />
      )}
    </View>
  );
}

export default BookmarksTab;
