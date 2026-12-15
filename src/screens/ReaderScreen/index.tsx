/**
 * 阅读页（章节阅读 + 目录跳章）
 *
 * - 路由参数只带一本书，页面自己订阅解析状态，不依赖书架页。
 * - 已封章的章节立即可读：按章节字节区间直读派生正文，不需要等整本解析完。
 * - 正文按段落虚拟化：FlatList 只渲染可视段落，段内按句拆 span，便于后续点句。
 * - 点击正文切换底部操作栏；底部“目录”打开左侧抽屉，目录只负责展示与回调。
 * - 听书模式：点操作栏“听书”从当前可视区第一句开始连播；点正文句子打断并从该句连播；右下角悬浮暂停按钮，暂停弹出听书设置底部栏；播放由 JS 层播放器独立驱动，翻章不影响播放。
 * - 听书视窗跟随：默认跟随播放句（仅播放段不可见时滚到段顶）并跨章跟随；暂停按钮上方的“跟字”按钮可开关跟随，开关只存在本次页面。
 * - 从书架进入时恢复上次“章 + 句”进度；目录与翻章仍从目标章章首开始。
 * - 目录、上一章、下一章统一走 jumpToChapter：目标章一律从章首开始。
 *
 * 本文件只做“组合”：正文点按手势、正文加载、进度恢复、正文滚动、听书跟随、阅读设置分别落在独立 hook / module。
 */

import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBookParseState } from '../../hooks/useBookParseState';
import type { RootStackParamList } from '../../navigation/types/navigation.types';
import { getBookKey } from '../../services/common/bookKey';
import { startBookParse } from '../../services/common/bookParseStore';
import { createBookmarkExcerpt } from '../../services/reader/bookmarkText';
import { layoutChapter } from '../../services/reader/chapterLayout';
import {
  getReaderBackground,
  getReaderTextStyle,
} from '../../services/reader/readerStyle';
import {
  getSentenceText,
  paragraphStartSentence,
} from '../../services/reader/readingAnchor';
import type { BookmarkRecord } from '../../types/bookmark.types';
import type { ParagraphLayout } from '../../types/reader.types';
import { useBodyScroll } from './hooks/useBodyScroll';
import { useBodyTapGesture } from './hooks/useBodyTapGesture';
import { useBookmarks } from './hooks/useBookmarks';
import { useChapterContent } from './hooks/useChapterContent';
import { useListenMode } from './hooks/useListenMode';
import { useListenViewFollow } from './hooks/useListenViewFollow';
import { useReaderSettings } from './hooks/useReaderSettings';
import { useReadingProgress } from './hooks/useReadingProgress';
import { useReadingRestore } from './hooks/useReadingRestore';
import type { ViewableItemsChangeInfo } from './types/bodyList.types';
import ReaderActionBar from './modules/ReaderActionBar';
import ReaderDrawer from './modules/ReaderDrawer';
import ReaderFooter from './modules/ReaderFooter';
import ReaderHeader from './modules/ReaderHeader';
import ReaderHint from './modules/ReaderHint';
import ReaderListenButton from './modules/ReaderListenButton';
import ReaderListenSheet from './modules/ReaderListenSheet';
import ReaderParagraph from './modules/ReaderParagraph';
import ReaderSettingsSheet from './modules/ReaderSettingsSheet';
import { styles } from './styles';

/** 阅读页：同一时间只渲染当前章，上下章与目录跳章都只改下标 */
function ReaderScreen() {
  const insets = useSafeAreaInsets();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'Reader'>>();
  const book = route.params.book;
  /** 书籍键与解析缓存同源，阅读进度按书键唯一 */
  const bookKey = getBookKey(book.id);
  /** 阅读进度：undefined 读取中，null 表示没有进度 */
  const { progress: readingProgress, saveAnchor } = useReadingProgress(bookKey);
  /** 本书书签；与正文标识、抽屉列表共用同一份状态 */
  const {
    bookmarks,
    ready: bookmarksReady,
    addBookmark,
    removeBookmark,
  } = useBookmarks(bookKey);
  /** 阅读外观设置：全局一份，修改即时生效并异步落库 */
  const { settings, updateSettings } = useReaderSettings();

  // 解析状态由仓库推送：进度、已封章列表都从这里来
  const { chapters, progress, status } = useBookParseState(book.id);

  /** 当前章下标：点击上一章 / 下一章 / 目录只改这个值 */
  const [index, setIndex] = useState(0);
  /** 底部操作栏是否显示：由正文点击切换 */
  const [barVisible, setBarVisible] = useState(false);
  /** 左侧目录抽屉是否显示 */
  const [drawerVisible, setDrawerVisible] = useState(false);
  /** 阅读设置弹窗是否显示 */
  const [settingsVisible, setSettingsVisible] = useState(false);
  /** 当前可视段落的起始句序号，用于收藏当前句与按钮文案 */
  const [visibleSentence, setVisibleSentence] = useState(0);
  /** 书签跳转后的临时高亮句；null 表示没有 */
  const [highlightSentence, setHighlightSentence] = useState<number | null>(
    null,
  );

  /** 用户是否已拖动正文：未拖动前不写进度 */
  const userScrolledRef = useRef(false);
  /** 当前可视句序号；点击瞬间用 ref 读取最新值 */
  const visibleSentenceRef = useRef(0);
  /** 最新章节 / 当前章下标 / 段落排版：供稳定的可视区回调读取 */
  const chaptersRef = useRef(chapters);
  const indexRef = useRef(index);
  const paragraphsRef = useRef<ParagraphLayout[]>([]);
  /** 当前可视区段落下标集合：判断播放段是否已在视窗内，避免重复滚动 */
  const visibleParagraphsRef = useRef<Set<number>>(new Set());

  // 渲染阶段同步最新值，确保可视区回调总能拿到当前章与当前排版
  chaptersRef.current = chapters;
  indexRef.current = index;

  /** 同时更新可视句 ref 与展示状态；值未变化时不触发重渲 */
  const updateVisibleSentence = useCallback((value: number) => {
    visibleSentenceRef.current = value;
    setVisibleSentence(prev => (prev === value ? prev : value));
  }, []);

  /** 清掉书签跳转的临时高亮句 */
  const clearHighlight = useCallback(() => {
    setHighlightSentence(null);
  }, []);

  // 进入阅读页即开始建立目录；命中缓存时仓库内部直接返回，不会重复解析
  useEffect(() => {
    startBookParse(book);
  }, [book]);

  const chapter = chapters[index];
  /** 章起点作为当前章身份；没有章节时用 -1 */
  const chapterKey = chapter?.start ?? -1;

  // 当前章正文：加载、快照与就绪派生全部封装在 hook 内
  const { text, loading, failed } = useChapterContent(book, chapter);

  // 只在正文快照变化时重新分段分句；操作栏 / 抽屉显隐不会触发重算
  const paragraphs = useMemo(
    () => (text ? layoutChapter(text) : []),
    [text],
  );
  // 可视区回调通过 ref 读取最新排版，避免回调因依赖变化而重新绑定
  paragraphsRef.current = paragraphs;

  // 每段首句在章内的序号：正文书签标识与当前可视句换算共用
  const paragraphSentenceStarts = useMemo(() => {
    let total = 0;
    return paragraphs.map(paragraph => {
      const start = total;
      total += paragraph.sentences.length;
      return start;
    });
  }, [paragraphs]);

  // 当前章已收藏句集合：正文浅黄标识与操作栏文案都读它
  const bookmarkedSentenceIndices = useMemo(() => {
    const indices = new Set<number>();
    if (!chapter) {
      return indices;
    }
    bookmarks.forEach(item => {
      if (item.chapterStart === chapter.start) {
        indices.add(item.sentenceIndex);
      }
    });
    return indices;
  }, [bookmarks, chapter]);

  /** 听书模式：JS 播放器状态对齐与操作转发（播放逻辑在 listenPlayer） */
  const listen = useListenMode(book, chapter?.start ?? -1);

  // 阅读区背景与正文字样式：只在设置变化时重算，段落 memo 依靠引用稳定跳过无关重渲
  const backgroundColor = useMemo(
    () => getReaderBackground(settings),
    [settings],
  );
  const textStyle = useMemo(() => getReaderTextStyle(settings), [settings]);

  /** 正文列表引用与程序化滚动：含 scrollToIndex 失败兜底重试 */
  const {
    bodyRef,
    scrollToTop,
    scrollToParagraph,
    handleScrollToIndexFailed,
    clearPendingScroll,
  } = useBodyScroll();

  /** 进度恢复与锚点定位：进入页面恢复上次位置，书签跳转复用同一套定位 */
  const { restoringRef, cancelRestore, jumpToAnchor } = useReadingRestore({
    readingProgress,
    chapters,
    status,
    chapterIndex: index,
    paragraphs,
    loading,
    failed,
    userScrolledRef,
    setChapterIndex: setIndex,
    updateVisibleSentence,
    clearHighlight,
    scrollToParagraph,
    scrollToTop,
    clearPendingScroll,
  });

  /** 段落是否在当前可视区内：供听书跟随判断是否需要滚动 */
  const isParagraphVisible = useCallback(
    (paragraphIndex: number) =>
      visibleParagraphsRef.current.has(paragraphIndex),
    [],
  );

  /** 听书自动切章：重置恢复 / 进度 / 高亮状态后切到播放章 */
  const handleAutoSwitchChapter = useCallback(
    (targetIndex: number, sentenceIndex: number) => {
      cancelRestore();
      userScrolledRef.current = false;
      updateVisibleSentence(sentenceIndex);
      clearHighlight();
      setIndex(targetIndex);
    },
    [cancelRestore, clearHighlight, updateVisibleSentence],
  );

  /** 听书视窗跟随：跟字开关、跨章切章与同章跟滚 */
  const { followView, toggleFollow, isFollowingScroll, releaseFollowLock } =
    useListenViewFollow({
      listening: listen.listening,
      playingChapterStart: listen.playingChapterStart,
      playingSentence: listen.playingSentence,
      speakingSentence: listen.speakingSentence,
      chapters,
      chapterIndex: index,
      paragraphs,
      loading,
      isParagraphVisible,
      scrollToParagraph,
      onSwitchChapter: handleAutoSwitchChapter,
    });

  // 换章后旧章节的可视段落集合失效，清空避免误判新章段落已可见
  useEffect(() => {
    visibleParagraphsRef.current.clear();
  }, [chapterKey]);

  // 正文点按手势：阅读模式切换底部操作栏；听书模式点句由句级 onPress 处理
  const gesture = useBodyTapGesture(() => {
    if (!listen.listening) {
      setBarVisible(visible => !visible);
    }
  });

  // 可视区配置：段落露出 10% 即视为可读；稳定引用避免 FlatList 警告
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 10 }).current;

  /**
   * 更新当前可视句，并在用户拖动后记录阅读进度。
   *
   * - 取最小可视段落下标，避免快速滚动时把屏幕底部段落当成当前位置；
   * - 无论是否写进度，都更新当前可视句，供底部“书签”按钮使用；
   * - 恢复期间与用户尚未拖动时都不写进度，防止覆盖旧锚点。
   */
  const handleViewableItemsChanged = useCallback(
    ({ viewableItems }: ViewableItemsChangeInfo) => {
      const visibleSet = visibleParagraphsRef.current;
      visibleSet.clear();

      const currentChapter = chaptersRef.current[indexRef.current];
      const layout = paragraphsRef.current;
      if (!currentChapter || layout.length === 0) {
        return;
      }

      let paragraphIndex = Number.MAX_SAFE_INTEGER;
      for (const token of viewableItems) {
        if (typeof token.index === 'number') {
          // 记录可视段落集合，供听书跟随判断播放段是否可见
          visibleSet.add(token.index);
          if (token.index < paragraphIndex) {
            paragraphIndex = token.index;
          }
        }
      }
      if (paragraphIndex === Number.MAX_SAFE_INTEGER) {
        return;
      }

      const sentenceIndex = paragraphStartSentence(layout, paragraphIndex);
      updateVisibleSentence(sentenceIndex);

      // 程序化定位（进度恢复 / 听书自动跟随）期间不写进度，只在用户拖动后写
      if (
        restoringRef.current ||
        isFollowingScroll() ||
        !userScrolledRef.current
      ) {
        return;
      }

      saveAnchor({
        chapterStart: currentChapter.start,
        chapterIndex: indexRef.current,
        sentenceIndex,
      });
    },
    [isFollowingScroll, restoringRef, saveAnchor, updateVisibleSentence],
  );

  /** 用户开始拖动：允许写进度，并清掉书签跳转的临时高亮 */
  const handleScrollBeginDrag = () => {
    userScrolledRef.current = true;
    clearHighlight();
    // 用户主动拖动：取消跟随滚动锁，后续进度写入按用户拖动处理
    releaseFollowLock();
    gesture.onScrollBeginDrag();
  };

  /** 把指定章章首作为当前进度立即保存 */
  const saveChapterStart = (targetIndex: number) => {
    const targetChapter = chapters[targetIndex];
    if (!targetChapter) {
      return;
    }
    saveAnchor({
      chapterStart: targetChapter.start,
      chapterIndex: targetIndex,
      sentenceIndex: 0,
    });
  };

  /**
   * 统一的章节跳转入口。
   *
   * - 目录、上一章、下一章都调用这里，目标章一律从章首开始；
   * - 同章跳转不会触发列表重建，因此显式滚回顶部；
   * - 换章依靠 key 变化重建列表，新章天然从顶部开始。
   */
  const jumpToChapter = (target: number, closeDrawer = false) => {
    // 换章会重建列表，旧手势的结束回调可能不再触发；先清空手势标记
    gesture.resetGesture();

    if (closeDrawer) {
      setDrawerVisible(false);
    }
    if (target < 0 || target >= chapters.length) {
      return;
    }

    // 用户主动跳章：永久取消本次进度恢复，目标章一律从章首开始
    cancelRestore();
    userScrolledRef.current = false;
    updateVisibleSentence(0);
    clearHighlight();

    if (target === index) {
      scrollToTop(false);
      saveChapterStart(target);
      return;
    }
    setIndex(target);
    saveChapterStart(target);
  };

  /**
   * 收藏 / 取消收藏当前可视句。
   *
   * 当前可视句取可视区顶部段落的起始句，与进度锚点同源；
   * 书签未加载完成、正文未就绪或正在定位时不写入。
   */
  const handleToggleBookmark = () => {
    if (!bookmarksReady || !chapter || !text || restoringRef.current) {
      return;
    }

    const sentenceIndex = visibleSentenceRef.current;
    const sentence = getSentenceText(paragraphs, sentenceIndex);
    if (!sentence) {
      return;
    }

    if (bookmarkedSentenceIndices.has(sentenceIndex)) {
      if (highlightSentence === sentenceIndex) {
        setHighlightSentence(null);
      }
      removeBookmark(chapter.start, sentenceIndex);
      return;
    }

    addBookmark({
      chapterStart: chapter.start,
      sentenceIndex,
      chapterTitle: chapter.title,
      excerpt: createBookmarkExcerpt(sentence),
    });
  };

  /**
   * 跳转到书签句。
   *
   * 复用进度恢复的锚点定位与滚动兜底；目标章未就绪时保留抽屉并提示。
   */
  const jumpToBookmark = (bookmark: BookmarkRecord) => {
    const targetIndex = chapters.findIndex(
      item => item.start === bookmark.chapterStart,
    );
    if (targetIndex < 0) {
      Alert.alert('章节尚未就绪', '请稍后再试');
      return;
    }

    gesture.resetGesture();
    userScrolledRef.current = false;
    updateVisibleSentence(bookmark.sentenceIndex);
    setHighlightSentence(bookmark.sentenceIndex);
    jumpToAnchor({
      chapterStart: bookmark.chapterStart,
      chapterIndex: targetIndex,
      sentenceIndex: bookmark.sentenceIndex,
    });
    setDrawerVisible(false);
    saveAnchor({
      chapterStart: bookmark.chapterStart,
      chapterIndex: targetIndex,
      sentenceIndex: bookmark.sentenceIndex,
    });
  };

  /** 删除书签；若删除的是当前跳转高亮目标，同时清掉高亮 */
  const handleRemoveBookmark = (bookmark: BookmarkRecord) => {
    if (
      chapter?.start === bookmark.chapterStart &&
      highlightSentence === bookmark.sentenceIndex
    ) {
      setHighlightSentence(null);
    }
    removeBookmark(bookmark.chapterStart, bookmark.sentenceIndex);
  };

  /** 听书入口：进入听书模式，从当前可视区第一句开始连播 */
  const handlePressListen = () => {
    setBarVisible(false);
    listen.enter(visibleSentenceRef.current);
  };

  const percent = Math.round(progress * 100);
  // 目录仍在建立等价于 parsing 状态，不再依赖额外的派生字段
  const building = status === 'parsing';
  const hasPrev = index > 0;
  const hasNext = index + 1 < chapters.length;

  return (
    // 背景色 + 透明度作用在页面最底层，正文透明叠加，改背景不会重排正文
    <View style={[styles.screen, { backgroundColor }]}>
      {/* 顶栏：返回书架 + 书名 + 目录建立进度 */}
      <ReaderHeader
        title={book.name}
        onBack={() => navigation.goBack()}
        building={building}
        percent={percent}
        topInset={insets.top}
      />

      {chapter ? (
        <FlatList
          // 换章时重建列表，滚动位置天然回到顶部
          key={chapterKey}
          ref={bodyRef}
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          // 常显纵向滚动条：Android 关闭淡出，iOS 保持系统滚动指示器
          showsVerticalScrollIndicator
          persistentScrollbar
          data={paragraphs}
          // 单章内段落顺序固定，下标即可作为稳定 key
          keyExtractor={(_, paragraphIndex) => String(paragraphIndex)}
          renderItem={({ item, index: paragraphIndex }) => (
            <ReaderParagraph
              paragraph={item}
              startSentenceIndex={paragraphSentenceStarts[paragraphIndex] ?? 0}
              bookmarkedSentenceIndices={bookmarkedSentenceIndices}
              highlightSentenceIndex={highlightSentence}
              speakingSentenceIndex={
                listen.listening ? listen.speakingSentence : null
              }
              onPressSentence={
                listen.listening ? listen.pressSentence : undefined
              }
              textStyle={textStyle}
            />
          )}
          ListHeaderComponent={
            <Text style={[styles.chapterTitle, { color: settings.fontColor }]}>
              {chapter.title}
            </Text>
          }
          // 正文未就绪或读取失败时，列表为空，用空态承载加载与提示
          ListEmptyComponent={
            loading ? (
              <ActivityIndicator style={styles.loading} />
            ) : failed ? (
              <Text style={styles.hint}>本章读取失败</Text>
            ) : (
              <Text style={styles.hint}>本章没有可显示的内容</Text>
            )
          }
          // 只渲染可视区附近的段落；段落高度不定，不设置 getItemLayout
          initialNumToRender={10}
          maxToRenderPerBatch={8}
          windowSize={8}
          // 用户拖动后按最小可视段落记录进度；恢复期间自动忽略
          viewabilityConfig={viewabilityConfig}
          onViewableItemsChanged={handleViewableItemsChanged}
          // 目标段落未渲染时按平均高度估算偏移并有限重试
          onScrollToIndexFailed={handleScrollToIndexFailed}
          onTouchStart={gesture.onTouchStart}
          onTouchEnd={gesture.onTouchEnd}
          onTouchCancel={gesture.onTouchCancel}
          // 一旦开始拖动就标记为滚动，抬起时不再切换操作栏
          onScrollBeginDrag={handleScrollBeginDrag}
          onMomentumScrollBegin={gesture.onMomentumScrollBegin}
          onMomentumScrollEnd={gesture.onMomentumScrollEnd}
        />
      ) : (
        // 还没有可读章节：展示加载 / 失败 / 重试
        <ReaderHint
          status={status}
          percent={percent}
          onRetry={() => startBookParse(book)}
        />
      )}

      {/* 底部翻章（上一章 / 章节计数 / 下一章）：操作栏贴底展开时会被完全覆盖，暂时隐藏避免残留 */}
      {!barVisible ? (
        <ReaderFooter
          counter={chapters.length === 0 ? '' : `${index + 1}/${chapters.length}`}
          hasPrev={hasPrev}
          hasNext={hasNext}
          onPrev={() => jumpToChapter(index - 1)}
          onNext={() => jumpToChapter(index + 1)}
          bottomInset={insets.bottom}
        />
      ) : null}

      {/* 点击正文后出现的底部操作栏：目录 / 书签 / 设置 / 听书 / 更多；听书模式隐藏 */}
      <ReaderActionBar
        visible={!listen.listening && barVisible}
        // 操作栏贴住屏幕底部，只需安全区高度让按钮避开手势条
        bottomInset={insets.bottom}
        onPressCatalog={() => setDrawerVisible(true)}
        bookmarked={bookmarkedSentenceIndices.has(visibleSentence)}
        onPressBookmark={handleToggleBookmark}
        onPressSettings={() => setSettingsVisible(true)}
        onPressListen={handlePressListen}
      />

      {/* 左侧抽屉：目录 / 书签两个 tab */}
      <ReaderDrawer
        visible={drawerVisible}
        chapters={chapters}
        currentIndex={index}
        building={building}
        percent={percent}
        bookmarks={bookmarks}
        bookmarksReady={bookmarksReady}
        onClose={() => setDrawerVisible(false)}
        onSelectChapter={target => jumpToChapter(target, true)}
        onSelectBookmark={jumpToBookmark}
        onRemoveBookmark={handleRemoveBookmark}
      />

      {/* 阅读设置：背景 / 透明度 / 字体 / 行距 / 段距，修改即时生效 */}
      <ReaderSettingsSheet
        visible={settingsVisible}
        settings={settings}
        onChange={updateSettings}
        onClose={() => setSettingsVisible(false)}
      />

      {/* 听书模式：右下角悬浮按钮组（跟字开关 + 暂停，停在翻章栏上方） */}
      {listen.listening ? (
        <ReaderListenButton
          bottomInset={insets.bottom}
          following={followView}
          onToggleFollow={toggleFollow}
          onPress={listen.pause}
        />
      ) : null}

      {/* 听书设置底部栏：暂停后弹出；遮罩继续阅读，停止听书退出模式 */}
      <ReaderListenSheet
        visible={listen.sheetVisible}
        onClose={listen.resume}
        onStop={listen.stop}
      />
    </View>
  );
}

export default ReaderScreen;
