/**
 * 听书播放器业务类型
 *
 * - 播放位置以「章起点 + 章内句序号」定位，与进度锚点、书签、UI 分句同一套刻度。
 * - 状态对象不可变：变化时整体替换，供 UI 用 useSyncExternalStore 订阅。
 */

/** 播放位置：章 + 句 */
export type ListenPosition = {
  /** 章身份：章节字节起点（ParsedChapterSpan.start），解析中稳定不变 */
  chapterStart: number;
  /** 章内句序号：与 UI 段落句序号（paragraphSentenceStarts 累加）同源 */
  sentenceIndex: number;
};

/** 听书播放器对外状态 */
export type ListenPlayerState = {
  /** 是否处于听书模式 */
  listening: boolean;
  /** 是否暂停（听书设置底部栏显示） */
  paused: boolean;
  /** 当前播放位置；null 表示还没开始或已停止 */
  position: ListenPosition | null;
};
