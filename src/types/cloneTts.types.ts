/**
 * CloneTTS 专用类型
 *
 * - 仅 CloneTTS 音色列表与设置表单使用，与 tts.types.ts 中的公共听书设置分离。
 */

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
