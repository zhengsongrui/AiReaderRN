/**
 * 阅读页共用类型
 *
 * - 章节排版与阅读定位锚点，被阅读服务、进度仓库、阅读页与测试共同引用。
 * - 定位语义统一为“章 + 句”：进度、书签、后续朗读都使用同一套锚点。
 */

/** 一段的排版结果：段内按句切开 */
export type ParagraphLayout = {
  /** 段内的句子列表，按原文顺序排列 */
  sentences: string[];
};

/** 一条“章 + 句”定位锚点 */
export type ReadingAnchor = {
  /** 章起点，全书唯一，用于定位章节 */
  chapterStart: number;
  /** 章下标，章起点失效时兜底 */
  chapterIndex: number;
  /** 章内句子序号，从 0 开始 */
  sentenceIndex: number;
};

/** 正文粗细档位：常规 / 加粗 */
export type ReaderFontWeight = 'normal' | 'bold';

/** 阅读页外观设置：全局一份，所有书共用，重启后保留 */
export type ReaderSettings = {
  /** 阅读背景色（十六进制） */
  backgroundColor: string;
  /** 背景不透明度，0-1；1 表示完全不透明 */
  backgroundOpacity: number;
  /** 正文字号（px） */
  fontSize: number;
  /** 正文字重档位 */
  fontWeight: ReaderFontWeight;
  /** 正文颜色（十六进制） */
  fontColor: string;
  /** 行高（px），控制句内行与行之间的距离 */
  lineHeight: number;
  /** 段间距（px），控制段与段之间的距离 */
  paragraphSpacing: number;
};
