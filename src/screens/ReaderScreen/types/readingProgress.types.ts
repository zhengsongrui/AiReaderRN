/**
 * 阅读进度业务类型
 *
 * - 只服务阅读页的阅读进度 Hook。
 */

import type { ReadingAnchor } from '../../../types/reader.types';

/** 阅读进度 Hook 返回值 */
export type ReadingProgressResult = {
  /** undefined 表示读取中；null 表示没有进度；否则为上次锚点 */
  progress: ReadingAnchor | null | undefined;
  /** 记录最新锚点并去抖落盘 */
  saveAnchor: (anchor: ReadingAnchor) => void;
};
