/**
 * 正文区业务类型
 *
 * - 只服务阅读页的 ReaderBody 组件：承接正文容器、列表配置与空态。
 * - 与 bodyList.types.ts / bodyScroll.types.ts 分工：那边是回调参数与滚动 Hook 契约，这里是组件属性。
 */

import type { RefObject } from 'react';
import type {
  FlatListInstance,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleProp,
  TextStyle,
} from 'react-native';

import type { ParsedChapterSpan } from '../../../types/parse.types';
import type { ParagraphLayout } from '../../../types/reader.types';
import type { BodyTapGesture } from './bodyTapGesture.types';
import type {
  ScrollToIndexFailedInfo,
  ViewableItemsChangeInfo,
} from './bodyList.types';

/** 正文区组件属性 */
export type ReaderBodyProps = {
  /** 当前章：提供列表 key 与章节标题 */
  chapter: ParsedChapterSpan;
  /** 当前章段落排版 */
  paragraphs: ParagraphLayout[];
  /** 每段首句在章内的句序号 */
  paragraphSentenceStarts: number[];
  /** 本章已收藏的段落下标集合 */
  bookmarkedParagraphIndices: ReadonlySet<number>;
  /** 书签跳转后的临时高亮句；null 表示没有 */
  highlightSentence: number | null;
  /** 听书模式下正在朗读的句序号；null 表示没有 */
  speakingSentence: number | null;
  /** 听书模式下点击句子的回调；不传表示句级不可点击 */
  onPressSentence?: (sentenceIndex: number) => void;
  /** 外观文字样式：字号 / 行高 / 字色 / 段间距 */
  textStyle: StyleProp<TextStyle>;
  /** 章节标题文字颜色 */
  titleColor: string;
  /** 正文是否加载中 */
  loading: boolean;
  /** 正文是否读取失败 */
  failed: boolean;
  /** 正文顶部留白：顶栏高度 + 阅读边距 */
  paddingTop: number;
  /** 正文底部留白：翻章栏高度 + 阅读边距 */
  paddingBottom: number;
  /** 正文列表引用：供程序化滚动使用 */
  bodyRef: RefObject<FlatListInstance | null>;
  /** 正文容器 onLayout：滚动条据此测量视口高度 */
  onLayout: (event: LayoutChangeEvent) => void;
  /** 可视区变化回调 */
  onViewableItemsChanged: (info: ViewableItemsChangeInfo) => void;
  /** 目标段落尚未渲染时的滚动失败兜底 */
  onScrollToIndexFailed: (info: ScrollToIndexFailedInfo) => void;
  /** 正文滚动回调 */
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** 用户开始拖动正文 */
  onScrollBeginDrag: () => void;
  /** 点按手势回调集合 */
  gesture: BodyTapGesture;
};
