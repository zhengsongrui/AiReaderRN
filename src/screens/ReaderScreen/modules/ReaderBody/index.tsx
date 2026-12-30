/**
 * 阅读页 · 正文区
 *
 * - 承接正文容器、章节标题、段落列表与加载 / 失败 / 空内容空态。
 * - 列表虚拟化参数、可视区配置、手势与滚动回调都在本模块集中绑定，页面只传状态与回调。
 * - 换章通过 key 重建列表，滚动位置天然回到顶部；页面据此同步复位滚动条与浮栏。
 * - 只负责展示与事件上抛，不读取章节正文、不写阅读进度。
 */

import { ActivityIndicator, FlatList, Text, View } from 'react-native';

import type { ReaderBodyProps } from '../../types/readerBody.types';
import ReaderParagraph from '../ReaderParagraph';
import { styles } from './styles';

/** 可视区配置：段落露出 10% 即视为可读；模块级稳定引用，避免 FlatList 警告 */
const VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 10 };

/** 正文区：正文列表 + 章节标题 + 空态 */
function ReaderBody({
  chapter,
  paragraphs,
  paragraphSentenceStarts,
  bookmarkedParagraphIndices,
  highlightSentence,
  speakingSentence,
  onPressSentence,
  textStyle,
  titleColor,
  loading,
  failed,
  paddingTop,
  paddingBottom,
  bodyRef,
  onLayout,
  onViewableItemsChanged,
  onScrollToIndexFailed,
  onScroll,
  onScrollBeginDrag,
  gesture,
}: ReaderBodyProps) {
  return (
    // onLayout 提供滚动条视口高度，复用滚动条 Hook 的测量结果
    <View style={styles.body} onLayout={onLayout}>
      <FlatList
        // 换章时重建列表，滚动位置天然回到顶部
        key={chapter.start}
        ref={bodyRef}
        style={styles.bodyList}
        // 上下留白按浮层栏高固定预留，栏显隐不会改变正文布局
        contentContainerStyle={[
          styles.bodyContent,
          { paddingTop, paddingBottom },
        ]}
        // 关闭系统滚动指示器，统一由页面常显滚动条展示
        showsVerticalScrollIndicator={false}
        data={paragraphs}
        // 单章内段落顺序固定，下标即可作为稳定 key
        keyExtractor={(_, paragraphIndex) => String(paragraphIndex)}
        renderItem={({ item, index: paragraphIndex }) => (
          <ReaderParagraph
            paragraph={item}
            startSentenceIndex={paragraphSentenceStarts[paragraphIndex] ?? 0}
            bookmarked={bookmarkedParagraphIndices.has(paragraphIndex)}
            highlightSentenceIndex={highlightSentence}
            speakingSentenceIndex={speakingSentence}
            onPressSentence={onPressSentence}
            textStyle={textStyle}
          />
        )}
        ListHeaderComponent={
          <Text style={[styles.chapterTitle, { color: titleColor }]}>
            {chapter.title}
          </Text>
        }
        // 正文未就绪或读取失败时列表为空，用空态承载加载与提示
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
        // 用户拖动后按最小可视段落记录进度；恢复期间由页面回调自动忽略
        viewabilityConfig={VIEWABILITY_CONFIG}
        onViewableItemsChanged={onViewableItemsChanged}
        // 目标段落未渲染时按平均高度估算偏移并有限重试
        onScrollToIndexFailed={onScrollToIndexFailed}
        onTouchStart={gesture.onTouchStart}
        onTouchEnd={gesture.onTouchEnd}
        onTouchCancel={gesture.onTouchCancel}
        // 滚动：记录偏移并同步浮栏显隐
        onScroll={onScroll}
        scrollEventThrottle={16}
        // 一旦开始拖动就标记为滚动，抬起时不再切换操作栏
        onScrollBeginDrag={onScrollBeginDrag}
        onMomentumScrollBegin={gesture.onMomentumScrollBegin}
        onMomentumScrollEnd={gesture.onMomentumScrollEnd}
      />
    </View>
  );
}

export default ReaderBody;
