/**
 * 听书引擎统一契约（仅 Android）
 *
 * 所有语音引擎（系统 TTS、IndexTTS、以后的在线音色等）都实现这套接口，
 * 业务层与朗读编排只认这套接口，换引擎不改调用方。
 *
 * 错误约定：reject 的错误必须带 code 字段（Error 上挂字段即可，不强制自建错误类）
 * - 'cancelled'：被新请求顶替或被 stop() 打断 → 上层静默处理；
 * - 其他（'init' / 'engine' / 'network' 等）：需要提示用户。
 */
/** 朗读句子定位：音频播放引擎按它查找已下载文件，其他引擎忽略该参数 */
export type TtsSpeakContext = {
  /** 书籍键（文件名去 .txt） */
  bookKey: string;
  /** 章节身份：章节正文起点偏移 */
  chapterStart: number;
  /** 句序号：与阅读 / 听书共用同一套分句 */
  sentenceIndex: number;
};

export type TtsEngine = {
  /** 初始化：幂等，失败后允许重试；不需要初始化的引擎直接 resolve */
  prepare(): Promise<void>;
  /**
   * 朗读一句：读完 resolve；被打断或被顶替时 reject 且 code 为 'cancelled'。
   * nextText 为同章下一句文本，支持预加载/排队的引擎据此提前准备下一句，减少句间间隔。
   * context 为当前句定位，只有「音频播放」引擎需要它来定位已下载文件。
   */
  speak(
    text: string,
    nextText?: string,
    context?: TtsSpeakContext,
  ): Promise<void>;
  /** 预取一句音频：只准备文件不发声，失败静默；不支持预取的引擎不实现 */
  prefetch?(text: string): void;
  /** 暂停当前句并保留播放进度；返回是否成功暂停；不支持继续播放的引擎不实现 */
  pause?(): Promise<boolean>;
  /** 从暂停处继续当前句；返回是否成功恢复；不支持继续播放的引擎不实现 */
  resume?(): Promise<boolean>;
  /** 立即停止发声：尽力而为，不 reject */
  stop(): Promise<void>;
};
