/**
 * 阅读页（章节阅读 + 目录跳章）
 *
 * - 路由参数只带一本书，页面自己订阅解析状态，不依赖书架页。
 * - 已封章的章节立即可读：按章节字节区间直读派生正文，不需要等整本解析完。
 * - 正文按段落虚拟化：FlatList 只渲染可视段落，段内按句拆 span，便于后续点句。
 * - 点击正文切换底部操作栏，拖动正文时立即隐藏操作栏；底部“目录”打开左侧抽屉，目录只负责展示与回调。
 * - 操作栏“书签”按视窗垂直中线所在段落收藏：整段下划线并在段落首行左侧显示书签图标；添加书签不跳转、不高亮，
 *   取消书签清理该段全部书签；抽屉书签跳转仍定位并高亮。
 * - 顶栏与底部翻章栏为覆盖式浮层：向下滚动隐藏，向上滚动或触底显示，隐藏时不重排正文；
 *   显隐采用上 / 下位移滑出滑入的动画，而不是直接消失与出现。
 * - 正文滚动条挂在页面根容器，层级高于顶栏与翻章栏，并占满屏幕右侧全高。
 * - 听书模式：点操作栏“听书”从当前可视区第一句开始连播；点正文句子打断并从该句连播；右下角悬浮暂停按钮，暂停弹出听书设置底部栏；播放由 JS 层播放器独立驱动，翻章不影响播放。
 * - 听书视窗跟随：默认跟随播放句（换段时按顶部栏偏移滚到段顶，同段不重复滚动）并跨章跟随；暂停按钮上方的“跟字”按钮可开关跟随，开关只存在本次页面。
 * - 从书架进入时恢复上次“章 + 句”进度；目录与翻章仍从目标章章首开始。
 * - 目录、上一章、下一章统一走 jumpToChapter：目标章一律从章首开始。
 * - 背景分层：白底 → 壁纸层（已启用壁纸竖向排列，按正文滚动百分比平移）→ 半透明色罩 → 正文。
 *
 * 本文件只做“组合”：章节跳转与书签操作在 useReaderNavigation，正文列表在 ReaderBody，
 * 正文点按手势、正文加载、进度恢复、正文滚动、听书跟随、阅读设置分别落在独立 hook / module。
 */

import {
  useFocusEffect,
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  StatusBar,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBookParseState } from '../../hooks/useBookParseState';
import { useWallpapers } from '../../hooks/useWallpapers';
import type { RootStackParamList } from '../../navigation/types/navigation.types';
import { getBookKey } from '../../services/common/bookKey';
import { startBookParse } from '../../services/common/bookParseStore';
import {
  estimateChapterContentHeight,
  findParagraphAtViewportCenter,
} from '../../services/reader/readerScrollMetrics';
import {
  getReaderBackground,
  getReaderScrimColor,
  getReaderTextStyle,
} from '../../services/reader/readerStyle';
import { paragraphStartSentence } from '../../services/reader/readingAnchor';
import type { ParagraphLayout } from '../../types/reader.types';
import { useBodyScroll } from './hooks/useBodyScroll';
import { useBodyTapGesture } from './hooks/useBodyTapGesture';
import { useBookmarks } from './hooks/useBookmarks';
import { useChapterContent } from './hooks/useChapterContent';
import { useListenMode } from './hooks/useListenMode';
import { useListenViewFollow } from './hooks/useListenViewFollow';
import { useReaderChrome } from './hooks/useReaderChrome';
import { useReaderNavigation } from './hooks/useReaderNavigation';
import { useReaderScrollbar } from './hooks/useReaderScrollbar';
import { useReaderSettings } from './hooks/useReaderSettings';
import { useReadingProgress } from './hooks/useReadingProgress';
import { useReadingRestore } from './hooks/useReadingRestore';
import { useSlideVisibility } from './hooks/useSlideVisibility';
import type { ViewableItemsChangeInfo } from './types/bodyList.types';
import ReaderActionBar from './modules/ReaderActionBar';
import ReaderBody from './modules/ReaderBody';
import ReaderDrawer from './modules/ReaderDrawer';
import ReaderFooter from './modules/ReaderFooter';
import ReaderHeader from './modules/ReaderHeader';
import ReaderHint from './modules/ReaderHint';
import ReaderListenButton from './modules/ReaderListenButton';
import ReaderListenSheet from './modules/ReaderListenSheet';
import ReaderScrollbar from './modules/ReaderScrollbar';
import ReaderSettingsSheet from './modules/ReaderSettingsSheet';
import ReaderWallpaper from './modules/ReaderWallpaper';
import { styles } from './styles';

/** 正文内容左右内边距：与 ReaderBody/styles.ts 的 bodyContent.paddingHorizontal 保持一致 */
const BODY_HORIZONTAL_PADDING = 20;
/** 正文内容与上下浮栏之间的阅读边距：传给 ReaderBody 的上下留白基准 */
const BODY_EDGE_PADDING = 16;
/** 顶栏浮层初始高度（不含安全区），实际高度由 onLayout 测量更新 */
const HEADER_HEIGHT_FALLBACK = 39;
/** 翻章栏浮层初始高度（不含安全区），实际高度由 onLayout 测量更新 */
const FOOTER_HEIGHT_FALLBACK = 57;

/** 阅读页：同一时间只渲染当前章，上下章与目录跳章都只改下标 */
function ReaderScreen() {
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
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
  /** 已启用壁纸：全局一份，按排序值升序，用于阅读页壁纸层 */
  const { enabledItems: enabledWallpapers } = useWallpapers();

  // 解析状态由仓库推送：进度、已封章列表都从这里来
  const { chapters, progress, status } = useBookParseState(book.id);

  /** 当前章下标：点击上一章 / 下一章 / 目录只改这个值 */
  const [index, setIndex] = useState(0);
  /** 底部操作栏是否显示：由正文点击切换，拖动正文或换章时隐藏 */
  const [barVisible, setBarVisible] = useState(false);
  /** 操作栏当前指向的视窗中线段落；-1 表示尚未定位或无正文 */
  const [barTargetParagraph, setBarTargetParagraph] = useState(-1);
  /** 阅读设置弹窗是否显示 */
  const [settingsVisible, setSettingsVisible] = useState(false);
  /** 书签跳转后的临时高亮句；null 表示没有。进度恢复与章节跳转 Hook 共用 */
  const [highlightSentence, setHighlightSentence] = useState<number | null>(
    null,
  );
  /** 覆盖式顶栏 / 翻章栏高度：正文内容据此留白，栏显隐时不重排 */
  const [headerHeight, setHeaderHeight] = useState(
    insets.top + HEADER_HEIGHT_FALLBACK,
  );
  const [footerHeight, setFooterHeight] = useState(
    insets.bottom + FOOTER_HEIGHT_FALLBACK,
  );
  // 沉浸式阅读：仅 Android 进入阅读页时隐藏系统状态栏，离开页面恢复
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') {
        return;
      }
      const entry = StatusBar.pushStackEntry({ hidden: true, animated: true });
      return () => StatusBar.popStackEntry(entry);
    }, []),
  );

  // 安全区变化（如隐藏状态栏）时先回退到新的兜底栏高，浮层 onLayout 会随后实测修正
  useEffect(() => {
    setHeaderHeight(insets.top + HEADER_HEIGHT_FALLBACK);
    setFooterHeight(insets.bottom + FOOTER_HEIGHT_FALLBACK);
  }, [insets.top, insets.bottom]);

  /** 用户是否已拖动正文：未拖动前不写进度 */
  const userScrolledRef = useRef(false);
  /** 正文当前滚动偏移：点击正文时据此计算视窗中线段落 */
  const scrollOffsetRef = useRef(0);
  /** 当前可视句序号；听书入口点击瞬间用 ref 读取最新值 */
  const visibleSentenceRef = useRef(0);
  /** 最新章节 / 当前章下标 / 段落排版：供稳定的可视区回调读取 */
  const chaptersRef = useRef(chapters);
  const indexRef = useRef(index);
  const paragraphsRef = useRef<ParagraphLayout[]>([]);
  // 渲染阶段同步最新值，确保可视区回调总能拿到当前章与当前排版
  chaptersRef.current = chapters;
  indexRef.current = index;

  /** 更新当前可视句 ref；不持有展示状态，避免滚动时触发重渲 */
  const updateVisibleSentence = useCallback((value: number) => {
    visibleSentenceRef.current = value;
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
  /** 章节标题文本：列表标题与正文高度估算共用 */
  const chapterTitle = chapter?.title ?? '';

  // 当前章排版：加载、快照与共享缓存全部封装在 hook 内
  const { paragraphs, loading, failed } = useChapterContent(book, chapter);
  // 可视区回调通过 ref 读取最新排版，避免回调因依赖变化而重新绑定
  paragraphsRef.current = paragraphs;

  // 每段首句在章内的序号：正文句子序号换算与当前可视句共用
  const paragraphSentenceStarts = useMemo(() => {
    let total = 0;
    return paragraphs.map(paragraph => {
      const start = total;
      total += paragraph.sentences.length;
      return start;
    });
  }, [paragraphs]);

  /** 听书模式：JS 播放器状态对齐与操作转发（播放逻辑在 listenPlayer） */
  const listen = useListenMode(book, chapter?.start ?? -1);

  // 阅读区背景与正文字样式：只在设置变化时重算，段落 memo 依靠引用稳定跳过无关重渲
  // 实色背景用于顶栏 / 翻章栏遮挡正文；半透明色罩叠在壁纸之上、正文之下
  const backgroundColor = useMemo(
    () => getReaderBackground(settings),
    [settings],
  );
  const scrimColor = useMemo(() => getReaderScrimColor(settings), [settings]);
  const textStyle = useMemo(() => getReaderTextStyle(settings), [settings]);

  /** 正文可用宽度：屏幕宽减去左右内边距 */
  const contentWidth = Math.max(
    windowWidth - BODY_HORIZONTAL_PADDING * 2,
    0,
  );

  /**
   * 整章正文内容高度估算。
   *
   * FlatList 开启虚拟化时 onContentSizeChange 只统计已渲染段落，内容高度会随滚动变化；
   * 这里按段落文本与当前排版参数一次性估算，滚动条长度从进入章节起保持稳定。
   */
  const bodyContentHeight = useMemo(
    () =>
      estimateChapterContentHeight({
        paragraphs,
        chapterTitle,
        contentWidth,
        settings,
        paddingTop: headerHeight + BODY_EDGE_PADDING,
        paddingBottom: footerHeight + BODY_EDGE_PADDING,
      }),
    [
      paragraphs,
      chapterTitle,
      contentWidth,
      settings,
      headerHeight,
      footerHeight,
    ],
  );

  /**
   * 正文列表引用与程序化滚动：含 scrollToIndex 失败兜底重试。
   * 传入顶栏高度 + 正文顶部边距作为顶部偏移，段落定位时避让顶栏。
   */
  const {
    bodyRef,
    scrollToTop,
    scrollToParagraph,
    handleScrollToIndexFailed,
    clearPendingScroll,
  } = useBodyScroll(headerHeight + BODY_EDGE_PADDING);

  /** 正文常显滚动条：内容高度使用估算值，避免虚拟化高度变化导致滑块抖动 */
  const bodyScrollbar = useReaderScrollbar(bodyContentHeight);
  /** 顶栏 / 分章栏自动显隐：向下滚动隐藏，向上滚动或触底显示 */
  const chrome = useReaderChrome(bodyContentHeight);
  /** 底部翻章栏显隐：顶栏可见且底部操作栏未展开时才显示 */
  const footerVisible = chrome.visible && !barVisible;
  /** 顶栏 / 翻章栏滑动进度：0 滑出屏幕，1 完全显示，按各自实测栏高换算位移 */
  const headerSlide = useSlideVisibility(chrome.visible);
  const footerSlide = useSlideVisibility(footerVisible);
  /** 取出稳定回调，供滚动组合与换章 effect 单独依赖 */
  const scrollBody = bodyScrollbar.onScroll;
  const resetBodyScrollbar = bodyScrollbar.reset;
  const scrollChrome = chrome.onScroll;
  const resetChrome = chrome.reset;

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

  /**
   * 正文点按手势：阅读模式切换底部操作栏；听书模式点句由句级 onPress 处理。
   * 打开操作栏时按视窗垂直中线确定收藏目标段落，滚动期间操作栏已隐藏，目标无需实时跟随。
   */
  const gesture = useBodyTapGesture(() => {
    if (listen.listening) {
      return;
    }
    if (barVisible) {
      setBarVisible(false);
      return;
    }
    setBarTargetParagraph(
      findParagraphAtViewportCenter({
        paragraphs: paragraphsRef.current,
        chapterTitle,
        contentWidth,
        settings,
        paddingTop: headerHeight + BODY_EDGE_PADDING,
        viewportHeight: bodyScrollbar.viewportHeight || windowHeight,
        scrollOffset: scrollOffsetRef.current,
      }),
    );
    setBarVisible(true);
  });
  // 手势回调由 Hook 内 useCallback 固定引用，单独取出供稳定回调依赖
  const { resetGesture } = gesture;

  /** 章节跳转与书签操作：统一跳转入口、抽屉显隐与段落收藏 */
  const readerNav = useReaderNavigation({
    chapters,
    chapterIndex: index,
    paragraphs,
    bookmarks,
    bookmarksReady,
    addBookmark,
    removeBookmark,
    highlightSentence,
    setHighlightSentence,
    restoringRef,
    userScrolledRef,
    setChapterIndex: setIndex,
    cancelRestore,
    jumpToAnchor,
    saveAnchor,
    scrollToTop,
    updateVisibleSentence,
    resetGesture,
    resetChrome,
  });

  /** 听书视窗跟随：跟字开关、跨章切章与同章按顶部栏偏移定位 */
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
      scrollToParagraph,
      onSwitchChapter: readerNav.switchChapterForListen,
    });

  // 换章后旧章节状态失效：复位滚动条与顶栏 / 分章栏，收起操作栏并清空收藏目标
  useEffect(() => {
    resetBodyScrollbar();
    resetChrome();
    setBarVisible(false);
    setBarTargetParagraph(-1);
  }, [chapterKey, resetBodyScrollbar, resetChrome]);

  /**
   * 更新当前可视句，并在用户拖动后记录阅读进度。
   *
   * - 取最小可视段落下标，避免快速滚动时把屏幕底部段落当成当前位置；
   * - 无论是否写进度，都更新当前可视句，供听书入口按可视区首句起播；
   * - 恢复期间与用户尚未拖动时都不写进度，防止覆盖旧锚点。
   */
  const handleViewableItemsChanged = useCallback(
    ({ viewableItems }: ViewableItemsChangeInfo) => {
      const currentChapter = chaptersRef.current[indexRef.current];
      const layout = paragraphsRef.current;
      if (!currentChapter || layout.length === 0) {
        return;
      }

      let paragraphIndex = Number.MAX_SAFE_INTEGER;
      for (const token of viewableItems) {
        if (typeof token.index === 'number' && token.index < paragraphIndex) {
          paragraphIndex = token.index;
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

  /** 用户开始拖动：隐藏操作栏，允许写进度，并清掉书签跳转的临时高亮 */
  const handleScrollBeginDrag = () => {
    userScrolledRef.current = true;
    clearHighlight();
    // 用户主动拖动：取消跟随滚动锁，后续进度写入按用户拖动处理
    releaseFollowLock();
    setBarVisible(false);
    gesture.onScrollBeginDrag();
  };

  /**
   * 正文滚动：始终更新滚动偏移与滚动条；
   * 只有用户主动拖动、且不在进度恢复 / 听书模式时，才按方向更新顶栏与分章栏显隐，
   * 避免进入页面恢复进度或听书跟字自动滚动误隐藏栏位。
   */
  const handleBodyScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollOffsetRef.current = event.nativeEvent.contentOffset.y;
      scrollBody(event);
      if (listen.listening || restoringRef.current || !userScrolledRef.current) {
        return;
      }
      scrollChrome(event);
    },
    [listen.listening, restoringRef, scrollBody, scrollChrome],
  );

  /** 听书入口：进入听书模式，从当前可视区第一句开始连播 */
  const handlePressListen = () => {
    setBarVisible(false);
    listen.enter(visibleSentenceRef.current);
  };

  /** 阅读设置弹窗：齿轮按钮前往设置页壁纸管理，先关闭弹窗 */
  const handleOpenWallpaperManager = useCallback(() => {
    setSettingsVisible(false);
    navigation.navigate('Settings', { tab: 'wallpaper' });
  }, [navigation]);

  const percent = Math.round(progress * 100);
  // 目录仍在建立等价于 parsing 状态，不再依赖额外的派生字段
  const building = status === 'parsing';
  const hasPrev = index > 0;
  const hasNext = index + 1 < chapters.length;

  return (
    // 背景分层：白底 → 壁纸层 → 半透明色罩 → 正文；改背景或透明度不会重排正文
    <View style={styles.screen}>
      {/* 壁纸层：已启用壁纸竖向排列，按正文滚动百分比平移，触顶 / 触底夹取 */}
      {enabledWallpapers.length > 0 ? (
        <ReaderWallpaper
          wallpapers={enabledWallpapers}
          screenWidth={windowWidth}
          viewportHeight={bodyScrollbar.viewportHeight}
          contentHeight={bodyContentHeight}
          scrollY={bodyScrollbar.scrollY}
        />
      ) : null}

      {/* 半透明色罩：背景色按透明度叠在壁纸之上，透明度越低壁纸越清晰 */}
      <View
        pointerEvents="none"
        style={[styles.scrim, { backgroundColor: scrimColor }]}
      />

      {/* 正文区：正文列表与空态；未就绪时展示加载 / 失败 / 重试 */}
      {chapter ? (
        <ReaderBody
          chapter={chapter}
          paragraphs={paragraphs}
          paragraphSentenceStarts={paragraphSentenceStarts}
          bookmarkedParagraphIndices={readerNav.bookmarkedParagraphIndices}
          highlightSentence={highlightSentence}
          speakingSentence={listen.listening ? listen.speakingSentence : null}
          onPressSentence={
            listen.listening ? listen.pressSentence : undefined
          }
          textStyle={textStyle}
          titleColor={settings.fontColor}
          loading={loading}
          failed={failed}
          paddingTop={headerHeight + BODY_EDGE_PADDING}
          paddingBottom={footerHeight + BODY_EDGE_PADDING}
          bodyRef={bodyRef}
          onLayout={bodyScrollbar.onLayout}
          onViewableItemsChanged={handleViewableItemsChanged}
          onScrollToIndexFailed={handleScrollToIndexFailed}
          onScroll={handleBodyScroll}
          onScrollBeginDrag={handleScrollBeginDrag}
          gesture={gesture}
        />
      ) : (
        <ReaderHint
          status={status}
          percent={percent}
          onRetry={() => startBookParse(book)}
        />
      )}

      {/* 顶栏浮层：常驻挂载，隐藏时向上滑出屏幕；底色遮住下方正文 */}
      <Animated.View
        // 滑出后不拦截正文触摸，滑入后恢复顶栏交互
        pointerEvents={chrome.visible ? 'auto' : 'none'}
        style={[
          styles.headerOverlay,
          {
            backgroundColor,
            // 位移按实测栏高换算：进度 0 时整栏移出屏幕上沿
            transform: [
              {
                translateY: headerSlide.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-headerHeight, 0],
                }),
              },
            ],
          },
        ]}
        onLayout={event => setHeaderHeight(event.nativeEvent.layout.height)}
      >
        <ReaderHeader
          title={book.name}
          onBack={() => navigation.goBack()}
          onSettings={() => navigation.navigate('Settings')}
          building={building}
          percent={percent}
          topInset={insets.top}
        />
      </Animated.View>

      {/* 底部翻章栏浮层：常驻挂载，操作栏展开或向下滚动时向下滑出屏幕 */}
      <Animated.View
        // 滑出后不拦截正文触摸，滑入后恢复翻章栏交互
        pointerEvents={footerVisible ? 'auto' : 'none'}
        style={[
          styles.footerOverlay,
          {
            backgroundColor,
            // 位移按实测栏高换算：进度 0 时整栏移出屏幕下沿
            transform: [
              {
                translateY: footerSlide.interpolate({
                  inputRange: [0, 1],
                  outputRange: [footerHeight, 0],
                }),
              },
            ],
          },
        ]}
        onLayout={event => setFooterHeight(event.nativeEvent.layout.height)}
      >
        <ReaderFooter
          counter={
            chapters.length === 0 ? '' : `${index + 1}/${chapters.length}`
          }
          hasPrev={hasPrev}
          hasNext={hasNext}
          onPrev={() => readerNav.jumpToChapter(index - 1)}
          onNext={() => readerNav.jumpToChapter(index + 1)}
          bottomInset={insets.bottom}
        />
      </Animated.View>

      {/* 正文滚动条：挂在页面根容器并占满右侧全高，层级高于顶栏 / 翻章栏浮层 */}
      {chapter ? (
        <ReaderScrollbar
          scrollY={bodyScrollbar.scrollY}
          contentHeight={bodyScrollbar.contentHeight}
          viewportHeight={bodyScrollbar.viewportHeight}
        />
      ) : null}

      {/* 点击正文后出现的底部操作栏：上行听书 / 音频下载，下行目录 / 书签 / 设置；拖动正文或听书模式隐藏 */}
      <ReaderActionBar
        visible={!listen.listening && barVisible}
        // 操作栏贴住屏幕底部，只需安全区高度让按钮避开手势条
        bottomInset={insets.bottom}
        onPressCatalog={readerNav.openDrawer}
        bookmarked={readerNav.bookmarkedParagraphIndices.has(
          barTargetParagraph,
        )}
        onPressBookmark={() => readerNav.toggleBookmark(barTargetParagraph)}
        onPressSettings={() => setSettingsVisible(true)}
        onPressListen={handlePressListen}
        onPressAudioDownload={() =>
          navigation.navigate('AudioManager', { book })
        }
      />

      {/* 左侧抽屉：目录 / 书签两个 tab */}
      <ReaderDrawer
        visible={readerNav.drawerVisible}
        chapters={chapters}
        currentIndex={index}
        building={building}
        percent={percent}
        bookmarks={bookmarks}
        bookmarksReady={bookmarksReady}
        onClose={readerNav.closeDrawer}
        onSelectChapter={target => readerNav.jumpToChapter(target, true)}
        onSelectBookmark={readerNav.jumpToBookmark}
        onRemoveBookmark={readerNav.deleteBookmark}
      />

      {/* 阅读设置：背景 / 壁纸入口 / 透明度 / 字体 / 字重 / 行距 / 段距，修改即时生效 */}
      <ReaderSettingsSheet
        visible={settingsVisible}
        settings={settings}
        onChange={updateSettings}
        onOpenWallpaperManager={handleOpenWallpaperManager}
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

      {/* 听书设置底部栏：暂停后弹出；可切换引擎与语速，遮罩继续阅读，停止听书退出模式 */}
      <ReaderListenSheet
        visible={listen.sheetVisible}
        onClose={listen.resume}
        onStop={listen.stop}
        engineId={listen.engineId}
        speed={listen.speed}
        onChangeEngine={listen.changeEngine}
        onChangeSpeed={listen.changeSpeed}
      />
    </View>
  );
}

export default ReaderScreen;
