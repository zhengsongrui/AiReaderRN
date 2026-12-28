/**
 * 阅读外观设置业务类型
 *
 * - 阅读页设置 Hook 的返回值与设置弹窗属性。
 * - 设置本体 ReaderSettings 被数据库层与阅读服务共用，放在公共 types。
 */

import type { ReaderSettings } from '../../../types/reader.types';
import type { WallpaperItem } from '../../../types/wallpaper.types';

/** 阅读外观设置 Hook 返回值 */
export type ReaderSettingsResult = {
  /** 当前生效设置 */
  settings: ReaderSettings;
  /** 合并修改：立即生效并异步写库 */
  updateSettings: (patch: Partial<ReaderSettings>) => void;
};

/** 阅读设置底部弹窗属性 */
export type ReaderSettingsSheetProps = {
  /** 是否显示 */
  visible: boolean;
  /** 当前生效设置，弹窗按它展示选中态 */
  settings: ReaderSettings;
  /** 已启用壁纸：按阅读页展示顺序，弹窗只做拖拽排序 */
  wallpapers: WallpaperItem[];
  /** 修改某项设置：只传变化的字段 */
  onChange: (patch: Partial<ReaderSettings>) => void;
  /** 保存拖拽后的已启用壁纸顺序（传新的 id 顺序） */
  onReorderWallpapers: (orderedEnabledIds: number[]) => void;
  /** 前往设置页壁纸管理 */
  onOpenWallpaperManager: () => void;
  /** 关闭弹窗 */
  onClose: () => void;
};
