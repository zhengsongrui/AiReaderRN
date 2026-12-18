/**
 * 听书 TTS 设置共用类型
 *
 * - 听书设置被数据库、公共设置服务、设置页与暂停弹窗共用，放在公共 types。
 * - 语速统一使用 10 进制档位：10 = 1.0x，12 = 1.2x，8 = 0.8x（与 CloneTTS 接口一致）。
 */

/** 当前支持的听书 TTS 引擎 id */
export type TtsEngineId = 'system' | 'clonetts';

/** 听书全局设置：单行持久化，各引擎参数直接平铺为字段 */
export type ListenSettings = {
  /** 当前听书 TTS 引擎 */
  engineId: TtsEngineId;
  /** 系统语音语速档位：10 = 1.0x */
  systemSpeed: number;
  /** CloneTTS 本地服务地址，默认 http://127.0.0.1:8883 */
  cloneBaseUrl: string;
  /** CloneTTS 音色别名（/api/voices 的 alias）；空串表示默认音色 */
  cloneVoice: string;
  /** CloneTTS 语速档位：10 = 1.0x */
  cloneSpeed: number;
  /** CloneTTS 预取后续句数：0 表示关闭预取 */
  clonePrefetchCount: number;
};

/** CloneTTS /api/voices 返回的音色项（字段按接口实测结果收敛） */
export type CloneTtsVoice = {
  /** 音色唯一 id */
  id: string;
  /** 音色展示名 */
  name: string;
  /** 音色别名：调用 /api/tts 时通过 voice 参数传入 */
  alias: string;
  /** 音色推理步数：数值越大精度越高、耗时越长 */
  numSteps: number;
};
