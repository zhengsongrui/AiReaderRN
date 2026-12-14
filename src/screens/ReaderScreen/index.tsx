/**
 * 阅读页（章节阅读 + 目录跳章）
 *
 * - 路由参数只带一本书，页面自己订阅解析状态，不依赖书架页。
 * - 已封章的章节立即可读：按章节字节区间直读派生正文，不需要等整本解析完。
 * - 正文按段落虚拟化：FlatList 只渲染可视段落，段内按句拆 span，便于后续点句。
 * - 点击正文切换底部操作栏；底部“目录”打开左侧抽屉，目录只负责展示与回调。
 * - 从书架进入时恢复上次“章 + 句”进度；目录与翻章仍从目标章章首开始。
 * - 目录、上一章、下一章统一走 jumpToChapter：目标章一律从章首开始。
 *
 * 本文件只做“组合”：手势、正文加载、顶栏、翻章栏、空态分别落在独立 hook / module。
 */

import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Text,
  View,
  type FlatListInstance,
} from 'react-native';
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
  clampSentenceIndex,
  findParagraphBySentence,
  getSentenceText,
  paragraphStartSentence,
} from '../../services/reader/readingAnchor';
import {
  isTtsCancelled,
  speakText,
} from '../../services/reader/tts/systemTts';
import type { BookmarkRecord } from '../../types/bookmark.types';
import type { ParagraphLayout, ReadingAnchor } from '../../types/reader.types';
import { useBodyTapGesture } from './hooks/useBodyTapGesture';
import { useBookmarks } from './hooks/useBookmarks';
import { useChapterContent } from './hooks/useChapterContent';
import { useReaderSettings } from './hooks/useReaderSettings';
import { useReadingProgress } from './hooks/useReadingProgress';
import type {
  ScrollToIndexFailedInfo,
  ViewableItemsChangeInfo,
} from './types/bodyList.types';
import ReaderActionBar from './modules/ReaderActionBar';
import ReaderDrawer from './modules/ReaderDrawer';
import ReaderFooter from './modules/ReaderFooter';
import ReaderHeader from './modules/ReaderHeader';
import ReaderHint from './modules/ReaderHint';
import ReaderParagraph from './modules/ReaderParagraph';
import ReaderSettingsSheet from './modules/ReaderSettingsSheet';
import { styles } from './styles';

/** 听书冒烟测试文本：先确认系统 TTS 通路可用，逐句朗读后续再接 */
const TTS_TEST_TEXT = '听书功能测试：系统本地语音合成已接通，可以离线朗读。';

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
  /** 待恢复 / 待跳转的锚点；null 表示没有待执行的滚动 */
  const [restoreTarget, setRestoreTarget] = useState<ReadingAnchor | null>(null);
  /** 当前可视段落的起始句序号，用于收藏当前句与按钮文案 */
  const [visibleSentence, setVisibleSentence] = useState(0);
  /** 书签跳转后的临时高亮句；null 表示没有 */
  const [highlightSentence, setHighlightSentence] = useState<number | null>(
    null,
  );

  /** 正文列表引用：同章跳转时用它回到章首 */
  const bodyRef = useRef<FlatListInstance>(null);

  /** 进度恢复只执行一次 */
  const restoredRef = useRef(false);
  /** 恢复滚动期间禁止写入进度，避免被初始可视区覆盖 */
  const restoringRef = useRef(false);
  /** 用户是否已拖动正文：未拖动前不写进度 */
  const userScrolledRef = useRef(false);
  /** 目标段落未渲染时的兜底重试次数 */
  const retryRef = useRef(0);
  /** 当前可视句序号；点击瞬间用 ref 读取最新值 */
  const visibleSentenceRef = useRef(0);
  /** 最新章节 / 当前章下标 / 段落排版：供稳定的可视区回调读取 */
  const chaptersRef = useRef(chapters);
  const indexRef = useRef(index);
  const paragraphsRef = useRef<ParagraphLayout[]>([]);

  // 渲染阶段同步最新值，确保可视区回调总能拿到当前章与当前排版
  chaptersRef.current = chapters;
  indexRef.current = index;

  /** 同时更新可视句 ref 与展示状态；值未变化时不触发重渲 */
  const updateVisibleSentence = useCallback((value: number) => {
    visibleSentenceRef.current = value;
    setVisibleSentence(prev => (prev === value ? prev : value));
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

  // 阅读区背景与正文字样式：只在设置变化时重算，段落 memo 依靠引用稳定跳过无关重渲
  const backgroundColor = useMemo(
    () => getReaderBackground(settings),
    [settings],
  );
  const textStyle = useMemo(() => getReaderTextStyle(settings), [settings]);

  /**
   * 进度恢复：等进度与章节都就绪后定位目标章。
   *
   * - 只执行一次，避免解析中章节增长时反复跳章；
   * - 优先按章起点匹配；解析中找不到时先等待，避免误跳到最后一章；
   * - 章起点彻底失效（文件被替换）时按章下标夹取。
   */
  useEffect(() => {
    if (restoredRef.current) {
      return;
    }
    if (readingProgress === undefined || chapters.length === 0) {
      return;
    }

    // 进度读取慢于用户操作：用户已经开始阅读，不再回跳
    if (userScrolledRef.current) {
      restoredRef.current = true;
      return;
    }

    // 没有进度：正常从章首开始
    if (!readingProgress) {
      restoredRef.current = true;
      return;
    }

    const byStart = chapters.findIndex(
      item => item.start === readingProgress.chapterStart,
    );
    // 解析中目标章可能尚未封章，先不夹取，等目录继续建立
    if (byStart < 0 && status === 'parsing') {
      return;
    }

    const targetIndex =
      byStart >= 0
        ? byStart
        : Math.min(
            Math.max(readingProgress.chapterIndex, 0),
            chapters.length - 1,
          );

    restoredRef.current = true;
    restoringRef.current = true;
    updateVisibleSentence(0);
    setHighlightSentence(null);
    setRestoreTarget({ ...readingProgress, chapterIndex: targetIndex });
    setIndex(targetIndex);
  }, [chapters, readingProgress, status, updateVisibleSentence]);

  /**
   * 正文就绪后把目标句序号换算成段落下标并滚动。
   *
   * - 进度恢复与书签跳转共用这一套定位；
   * - 段落高度不定且嵌套句 span 无法精确测量，落点是目标句所在段顶部；
   * - 目标是首段时显式回顶，保证同章书签跳转不会停在旧位置。
   */
  useEffect(() => {
    if (!restoreTarget || index !== restoreTarget.chapterIndex) {
      return;
    }
    // 正文读取失败或本章没有段落：结束恢复流程，避免 restoringRef 永久锁住进度与书签
    if (failed || (!loading && paragraphs.length === 0)) {
      restoringRef.current = false;
      setRestoreTarget(null);
      return;
    }
    if (loading) {
      return;
    }

    const sentenceIndex = clampSentenceIndex(
      paragraphs,
      restoreTarget.sentenceIndex,
    );
    const paragraphIndex = findParagraphBySentence(paragraphs, sentenceIndex);
    const list = bodyRef.current;

    if (!list) {
      restoringRef.current = false;
      setRestoreTarget(null);
      return;
    }

    // 当前可视句与本段首句对齐，后续收藏操作以落点段首为准
    updateVisibleSentence(paragraphStartSentence(paragraphs, paragraphIndex));

    if (paragraphIndex <= 0) {
      list.scrollToOffset({ offset: 0, animated: false });
      restoringRef.current = false;
      setRestoreTarget(null);
      return;
    }

    retryRef.current = 0;
    // 等当前帧渲染完成再滚，确保 FlatList 已拿到段落数据
    const frame = requestAnimationFrame(() => {
      list.scrollToIndex({
        index: paragraphIndex,
        viewPosition: 0,
        animated: false,
      });
    });
    // 留出兜底重试窗口后再解锁保存
    const timer = setTimeout(() => {
      restoringRef.current = false;
      setRestoreTarget(null);
    }, 300);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [failed, index, loading, paragraphs, restoreTarget, updateVisibleSentence]);

  // 正文点按手势：位移在阈值内且未滚动时切换底部操作栏
  const gesture = useBodyTapGesture(() => setBarVisible(visible => !visible));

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

      if (restoringRef.current || !userScrolledRef.current) {
        return;
      }

      saveAnchor({
        chapterStart: currentChapter.start,
        chapterIndex: indexRef.current,
        sentenceIndex,
      });
    },
    [saveAnchor, updateVisibleSentence],
  );

  /** 用户开始拖动：允许写进度，并清掉书签跳转的临时高亮 */
  const handleScrollBeginDrag = () => {
    userScrolledRef.current = true;
    setHighlightSentence(null);
    gesture.onScrollBeginDrag();
  };

  /** 目标段落尚未渲染时按平均高度估算偏移，下一帧有限重试 */
  const handleScrollToIndexFailed = (info: ScrollToIndexFailedInfo) => {
    // 只服务恢复流程；用户已手动滚动后不再干预
    if (!restoringRef.current || retryRef.current >= 2) {
      return;
    }
    retryRef.current += 1;
    bodyRef.current?.scrollToOffset({
      offset: info.averageItemLength * info.index,
      animated: false,
    });
    setTimeout(() => {
      // 重试窗口内用户可能已跳章并取消恢复，此时不得再滚旧目标
      if (!restoringRef.current) {
        return;
      }
      bodyRef.current?.scrollToIndex({
        index: info.index,
        viewPosition: 0,
        animated: false,
      });
    }, 80);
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
    restoredRef.current = true;
    restoringRef.current = false;
    setRestoreTarget(null);
    userScrolledRef.current = false;
    retryRef.current = 0;
    updateVisibleSentence(0);
    setHighlightSentence(null);

    if (target === index) {
      bodyRef.current?.scrollToOffset({ offset: 0, animated: false });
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
    restoredRef.current = true;
    restoringRef.current = true;
    userScrolledRef.current = false;
    retryRef.current = 0;
    updateVisibleSentence(bookmark.sentenceIndex);
    setHighlightSentence(bookmark.sentenceIndex);
    setRestoreTarget({
      chapterStart: bookmark.chapterStart,
      chapterIndex: targetIndex,
      sentenceIndex: bookmark.sentenceIndex,
    });
    setIndex(targetIndex);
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

  /**
   * 听书入口（本轮只做通路测试）。
   *
   * 不读正文，只朗读一段固定文本：用于确认原生模块、中文引擎与离线合成都正常，
   * 逐句编排等通路验证通过后再接。初始化与朗读都由 speakText 内部串好。
   */
  const handlePressListen = async () => {
    setBarVisible(false);
    try {
      await speakText(TTS_TEST_TEXT);
    } catch (error) {
      // 连点听书时，后一次会顶替前一次，属于正常流程，不提示
      if (isTtsCancelled(error)) {
        return;
      }
      // 初始化失败（无引擎 / 无中文语音数据）与朗读失败走同一个提示
      Alert.alert('无法朗读', (error as Error)?.message ?? '系统朗读不可用');
    }
  };

  const percent = Math.round(progress * 100);
  // 目录仍在建立等价于 parsing 状态，不再依赖额外的派生字段
  const building = status === 'parsing';
  const hasPrev = index > 0;
  const hasNext = index + 1 < chapters.length;

  return (
    // 背景色 + 透明度作用在页面最底层，正文透明叠加，改背景不会重排正文
    <View style={[styles.screen, { backgroundColor }]}>
      {/* 顶栏：返回书架 + 书名 + 章节序号 + 目录建立进度 */}
      <ReaderHeader
        title={book.name}
        counter={chapters.length === 0 ? '' : `${index + 1}/${chapters.length}`}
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
          data={paragraphs}
          // 单章内段落顺序固定，下标即可作为稳定 key
          keyExtractor={(_, paragraphIndex) => String(paragraphIndex)}
          renderItem={({ item, index: paragraphIndex }) => (
            <ReaderParagraph
              paragraph={item}
              startSentenceIndex={paragraphSentenceStarts[paragraphIndex] ?? 0}
              bookmarkedSentenceIndices={bookmarkedSentenceIndices}
              highlightSentenceIndex={highlightSentence}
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

      {/* 底部翻章：操作栏贴底展开时会被完全覆盖，暂时隐藏避免残留 */}
      {!barVisible ? (
        <ReaderFooter
          hasPrev={hasPrev}
          hasNext={hasNext}
          onPrev={() => jumpToChapter(index - 1)}
          onNext={() => jumpToChapter(index + 1)}
          bottomInset={insets.bottom}
        />
      ) : null}

      {/* 点击正文后出现的底部操作栏：目录 / 书签 / 设置 / 更多 */}
      <ReaderActionBar
        visible={barVisible}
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
    </View>
  );
}

export default ReaderScreen;
