/**
 * 阅读页（章节阅读 + 目录跳章）
 *
 * - 路由参数只带一本书，页面自己订阅解析状态，不依赖书架页。
 * - 已封章的章节立即可读：按章节字节区间直读派生正文，不需要等整本解析完。
 * - 正文按段落虚拟化：FlatList 只渲染可视段落，段内按句拆 span，便于后续点句。
 * - 点击正文切换底部操作栏；底部“目录”打开左侧抽屉，目录只负责展示与回调。
 * - 目录、上一章、下一章统一走 jumpToChapter：目标章一律从章首开始。
 * - 目录建立未完成时顶部显示细进度条，抽屉内也能看到目录进度。
 */

import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  View,
  type DimensionValue,
  type FlatListInstance,
  type GestureResponderEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBookParseState } from '../../hooks/useBookParseState';
import type { RootStackParamList } from '../../navigation/types';
import { startBookParse } from '../../services/bookParseStore';
import { layoutChapter } from '../../services/books/chapterLayout';
import { readChapterText } from '../../services/books/chapterReader';
import type { BookParseStatus } from '../../types/book';
import ReaderActionBar from './modules/ReaderActionBar';
import ReaderDrawer from './modules/ReaderDrawer';
import ReaderParagraph from './modules/ReaderParagraph';
import { styles } from './styles';

/** 点击判定阈值：按下到抬起的位移超过该值视为滚动，不切换操作栏 */
const TAP_MOVE_LIMIT = 10;

/** 当前章正文快照：章起点与正文/失败标记绑定，避免换章后继续显示旧正文 */
type ChapterContent = {
  /** 快照所属章的起点（全书唯一） */
  chapterStart: number;
  /** 正文；null 表示读取失败 */
  text: string | null;
  /** 本章是否读取失败 */
  failed: boolean;
};

/** 还没有已封章章节时的提示文案 */
function emptyHint(status: BookParseStatus, percent: number): string {
  if (status === 'error') {
    return '解析失败，请重试';
  }
  if (status === 'ready') {
    return '这本书没有可显示的章节';
  }
  return `正在建立目录 ${percent}%`;
}

/** 阅读页：同一时间只渲染当前章，上下章与目录跳章都只改下标 */
function ReaderScreen() {
  const insets = useSafeAreaInsets();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'Reader'>>();
  const book = route.params.book;

  // 解析状态由仓库推送：进度、已封章列表都从这里来
  const { chapters, progress, status } = useBookParseState(book.id);

  /** 当前章下标：点击上一章 / 下一章 / 目录只改这个值 */
  const [index, setIndex] = useState(0);
  /** 已加载正文快照；不属于当前章时一律按加载中渲染 */
  const [content, setContent] = useState<ChapterContent | null>(null);
  /** 底部操作栏是否显示：由正文点击切换 */
  const [barVisible, setBarVisible] = useState(false);
  /** 左侧目录抽屉是否显示 */
  const [drawerVisible, setDrawerVisible] = useState(false);

  /** 正文列表引用：同章跳转时用它回到章首 */
  const bodyRef = useRef<FlatListInstance>(null);
  /** 本次触摸起点；null 表示没有正在跟踪的触摸 */
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  /** 本次触摸是否已转为滚动 */
  const dragged = useRef(false);
  /** 是否处于惯性滚动中，避免点停滚动时误触发操作栏 */
  const momentum = useRef(false);

  // 进入阅读页即开始建立目录；命中缓存时仓库内部直接返回，不会重复解析
  useEffect(() => {
    startBookParse(book);
  }, [book]);

  // 已封章对象在状态里引用不变，因此这个副作用只在换章或该章首次可读时触发
  const chapter = chapters[index];
  /** 章起点作为当前章身份；没有章节时用 -1 */
  const chapterKey = chapter?.start ?? -1;

  useEffect(() => {
    if (!chapter) {
      return;
    }
    // active 用于丢弃换章 / 卸载后返回的旧结果
    let active = true;
    readChapterText(book, chapter)
      .then(result => {
        if (active) {
          setContent({
            chapterStart: chapter.start,
            text: result,
            failed: false,
          });
        }
      })
      .catch(() => {
        if (active) {
          setContent({
            chapterStart: chapter.start,
            text: null,
            failed: true,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [book, chapter]);

  // 快照必须属于当前章：换章后的第一帧就显示加载中，不会短暂串章
  const contentReady = content?.chapterStart === chapterKey;
  const loading = chapter != null && !contentReady;
  const failed = contentReady ? content?.failed === true : false;
  const text = contentReady ? content?.text ?? '' : '';

  // 只在正文快照变化时重新分段分句；操作栏 / 抽屉显隐不会触发重算
  const paragraphs = useMemo(
    () => (contentReady && text ? layoutChapter(text) : []),
    [contentReady, text],
  );

  /**
   * 记录触摸起点；每次新触摸都重置滚动标记。
   * 只做轻量记录，不阻塞 FlatList 自身的手势处理。
   */
  const handleTouchStart = (event: GestureResponderEvent) => {
    touchStart.current = {
      x: event.nativeEvent.pageX,
      y: event.nativeEvent.pageY,
    };
    dragged.current = false;
  };

  /** 触摸结束：位移在阈值内且未滚动时，切换底部操作栏 */
  const handleTouchEnd = (event: GestureResponderEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || dragged.current || momentum.current) {
      return;
    }
    const moved =
      Math.abs(event.nativeEvent.pageX - start.x) +
      Math.abs(event.nativeEvent.pageY - start.y);
    if (moved > TAP_MOVE_LIMIT) {
      return;
    }
    setBarVisible(visible => !visible);
  };

  /** 触摸被系统取消：清掉起点，避免下一次抬起误判 */
  const handleTouchCancel = () => {
    touchStart.current = null;
    dragged.current = false;
  };

  /**
   * 统一的章节跳转入口。
   *
   * - 目录、上一章、下一章都调用这里，目标章一律从章首开始；
   * - 同章跳转不会触发列表重建，因此显式滚回顶部；
   * - 换章依靠 key 变化重建列表，新章天然从顶部开始。
   */
  const jumpToChapter = (target: number, closeDrawer = false) => {
    // 换章会重建列表，旧手势的结束回调可能不再触发；
    // 这里主动清空标记，避免新章一直把点击误判为滚动中
    touchStart.current = null;
    dragged.current = false;
    momentum.current = false;

    if (closeDrawer) {
      setDrawerVisible(false);
    }
    if (target < 0 || target >= chapters.length) {
      return;
    }
    if (target === index) {
      bodyRef.current?.scrollToOffset({ offset: 0, animated: false });
      return;
    }
    setIndex(target);
  };

  const percent = Math.round(progress * 100);
  // 目录仍在建立等价于 parsing 状态，不再依赖额外的派生字段
  const building = status === 'parsing';
  const hasPrev = index > 0;
  const hasNext = index + 1 < chapters.length;

  return (
    <View style={styles.screen}>
      {/* 顶栏：返回书架 + 书名 + 章节序号；paddingTop 避让状态栏 / 刘海 */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          hitSlop={8}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="返回书架"
        >
          <Text style={styles.back}>返回</Text>
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {book.name}
        </Text>
        <Text style={styles.counter}>
          {chapters.length === 0 ? '' : `${index + 1}/${chapters.length}`}
        </Text>
      </View>

      {/* 目录建立进度：仅解析未结束时显示，表示目录而非导入进度 */}
      {building ? (
        <View style={styles.progressTrack}>
          <View
            style={[styles.progressFill, { width: `${percent}%` as DimensionValue }]}
          />
        </View>
      ) : null}

      {chapter ? (
        <FlatList
          // 换章时重建列表，滚动位置天然回到顶部
          key={chapterKey}
          ref={bodyRef}
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          data={paragraphs}
          // 单章内段落顺序固定，下标即可作为稳定 key
          keyExtractor={(_, paragraphIndex) => String(paragraphIndex)}
          renderItem={({ item }) => <ReaderParagraph paragraph={item} />}
          ListHeaderComponent={
            <Text style={styles.chapterTitle}>{chapter.title}</Text>
          }
          // 正文未就绪或读取失败时，列表为空，用空态承载加载与提示
          ListEmptyComponent={
            loading ? (
              <ActivityIndicator style={styles.loading} />
            ) : failed ? (
              <Text style={styles.hint}>本章读取失败</Text>
            ) : undefined
          }
          // 只渲染可视区附近的段落；段落高度不定，不设置 getItemLayout
          initialNumToRender={10}
          maxToRenderPerBatch={8}
          windowSize={8}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchCancel}
          // 一旦开始拖动就标记为滚动，抬起时不再切换操作栏
          onScrollBeginDrag={() => {
            dragged.current = true;
          }}
          onMomentumScrollBegin={() => {
            momentum.current = true;
          }}
          onMomentumScrollEnd={() => {
            momentum.current = false;
          }}
        />
      ) : (
        <View style={styles.hintArea}>
          <Text style={styles.hint}>{emptyHint(status, percent)}</Text>
          {/** 解析失败时给页内重试入口，不必返回书架再点一次 */}
          {status === 'error' ? (
            <Pressable
              style={styles.retryButton}
              onPress={() => startBookParse(book)}
              accessibilityRole="button"
              accessibilityLabel="重试解析"
            >
              <Text style={styles.retryText}>重试解析</Text>
            </Pressable>
          ) : null}
        </View>
      )}

      {/* 底部翻章：只在本章可读时才可点，边界章节置灰 */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable
          style={[styles.navButton, !hasPrev && styles.navButtonDisabled]}
          disabled={!hasPrev}
          onPress={() => jumpToChapter(index - 1)}
          accessibilityRole="button"
        >
          <Text style={styles.navText}>上一章</Text>
        </Pressable>
        <Pressable
          style={[styles.navButton, !hasNext && styles.navButtonDisabled]}
          disabled={!hasNext}
          onPress={() => jumpToChapter(index + 1)}
          accessibilityRole="button"
        >
          <Text style={styles.navText}>下一章</Text>
        </Pressable>
      </View>

      {/* 点击正文后出现的底部操作栏：本轮只有“目录”入口 */}
      <ReaderActionBar
        visible={barVisible}
        // 翻章栏高度 = 12 + 44 + 12 + 底部安全区，再留 8 间距
        bottomOffset={insets.bottom + 76}
        onPressCatalog={() => setDrawerVisible(true)}
      />

      {/* 左侧抽屉：目录 / 书签两个 tab；书签本轮只有空态 */}
      <ReaderDrawer
        visible={drawerVisible}
        chapters={chapters}
        currentIndex={index}
        building={building}
        percent={percent}
        onClose={() => setDrawerVisible(false)}
        onSelectChapter={target => jumpToChapter(target, true)}
      />
    </View>
  );
}

export default ReaderScreen;
