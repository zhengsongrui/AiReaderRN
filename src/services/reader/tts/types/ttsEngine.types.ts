/**
 * 听书引擎统一契约（仅 Android）
 *
 * 所有语音引擎（系统 TTS、IndexTTS、以后的在线音色等）都实现这三个方法，
 * 业务层与朗读编排只认这套接口，换引擎不改调用方。
 *
 * 错误约定：reject 的错误必须带 code 字段（Error 上挂字段即可，不强制自建错误类）
 * - 'cancelled'：被新请求顶替或被 stop() 打断 → 上层静默处理；
 * - 其他（'init' / 'engine' / 'network' 等）：需要提示用户。
 *
 * 预留（本轮只留注释，不实现）：
 * - createCancelledError()：给以后 HTTP 引擎 abort 时构造带 code 的错误用；
 * - speak 的第二参 options（语速 / 音色 / 情感）：接入时给 speak 加可选参数即可，
 *   不传时各引擎使用自身默认配置，现有引擎与调用点不受影响。
 */
export type TtsEngine = {
  /** 初始化：幂等，失败后允许重试；不需要初始化的引擎直接 resolve */
  prepare(): Promise<void>;
  /** 朗读一句：读完 resolve；被打断或被顶替时 reject 且 code 为 'cancelled' */
  speak(text: string): Promise<void>;
  /** 立即停止发声：尽力而为，不 reject */
  stop(): Promise<void>;
};
