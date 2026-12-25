/**
 * 音频下载与播放共用类型
 *
 * - 下载记录（已落盘句子）、下载队列内存态、页面展示用的句子状态都集中在这里。
 * - 只有「已下载完成」的记录会持久化；排队中 / 下载中 / 已暂停 / 失败只存在内存。
 */

/** 一条已下载记录：与 audio_downloads 表一行对应 */
export type AudioDownloadRecord = {
  /** 书籍键（文件名去 .txt），与 chapters / books 表同源 */
  bookKey: string;
  /** 章节身份：章节在正文中的起点偏移 */
  chapterStart: number;
  /** 句序号：与阅读 / 听书共用同一套分句 */
  sentenceIndex: number;
  /** 文件扩展名（含点），文件名由章节起点 + 句序号 + 扩展名推导 */
  extension: string;
  /** 生成该文件的下载引擎 id，仅记录与展示 */
  engineId: string;
  /** 文件字节数 */
  fileSize: number;
  /** 下载完成时间戳（毫秒） */
  createdAt: number;
};

/** 下载队列项状态（内存态） */
export type AudioQueueItemState = 'queued' | 'downloading' | 'paused' | 'failed';

/** 下载队列中的一项 */
export type AudioQueueItem = {
  /** 书籍路径（ShelfBook.id）：需要 bookKey 时用 getBookKey 现算 */
  bookId: string;
  /** 章节身份：章节正文起点 */
  chapterStart: number;
  /** 句序号 */
  sentenceIndex: number;
  /** 当前状态 */
  state: AudioQueueItemState;
  /** 下载进度 0~1；未知时为 0 */
  progress: number;
  /** 失败原因：仅 failed 状态有值 */
  error?: string;
};

/** 队列快照：不可变对象，状态变化时整体替换，供 useSyncExternalStore 订阅 */
export type AudioQueueSnapshot = {
  /** 队列内全部项（含排队、下载中、已暂停、失败） */
  items: AudioQueueItem[];
  /** 各状态计数：页面顶部汇总用 */
  counts: { queued: number; downloading: number; paused: number; failed: number };
  /** 是否还有排队中或下载中的任务（用于禁用重复点击） */
  active: boolean;
  /** 修订号：仅在有句子下载完成并写入记录时自增，页面据此刷新已下载列表 */
  revision: number;
};

/** 句子展示状态：已有记录优先，其次取队列内存态 */
export type AudioSentenceStatus =
  | 'none'
  | 'queued'
  | 'downloading'
  | 'paused'
  | 'downloaded'
  | 'failed';

/** 句子展示状态与附加信息 */
export type AudioSentenceView = {
  /** 展示状态 */
  status: AudioSentenceStatus;
  /** 下载进度 0~1，仅 downloading 有意义 */
  progress: number;
  /** 失败原因，仅 failed 有值 */
  error?: string;
};

/** 单本书的音频统计：设置页「缓存管理」列表用 */
export type AudioBookStat = {
  /** 书籍键 */
  bookKey: string;
  /** 已下载句数 */
  count: number;
  /** 已下载音频总字节数 */
  totalSize: number;
};

/** 章节级下载进度：音频管理页章节行用 */
export type AudioChapterProgress = {
  /** 章节起点 */
  chapterStart: number;
  /** 已下载句数 */
  downloaded: number;
  /** 本章总句数：null 表示尚未按需计算 */
  total: number | null;
};
