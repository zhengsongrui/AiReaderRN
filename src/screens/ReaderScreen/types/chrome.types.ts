/**
 * 阅读页顶栏 / 分章栏自动显隐业务类型
 *
 * - 只服务阅读页正文滚动时的栏位显隐逻辑。
 */

import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

/** 顶栏 / 分章栏自动显隐 Hook 返回值 */
export type ReaderChromeState = {
  /** 顶栏 / 分章栏当前是否显示 */
  visible: boolean;
  /** 正文滚动事件：根据方向与触底状态更新显隐 */
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** 复位为显示并清空方向基准：换章 / 跳章时调用 */
  reset: () => void;
};
