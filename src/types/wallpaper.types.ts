/**
 * 阅读背景壁纸共用类型
 *
 * - 被壁纸仓储、导入服务、状态 Store、设置页与阅读页共用，因此放在公共 types。
 * - 只描述业务字段，不包含绝对路径：文件路径由 `services/reader/wallpaper/wallpaperPaths` 按
 *   `fileName` 现场推导，避免 iOS 沙盒路径变化后旧记录失效。
 */

/** 一条已上传的壁纸记录 */
export type WallpaperItem = {
  /** 数据库自增主键，同时作为列表 key 与排序重排身份 */
  id: number;
  /** 私有壁纸目录下的文件名（含扩展名），不含目录与协议前缀 */
  fileName: string;
  /** 原图像素宽，用于按屏幕宽度换算展示高度 */
  width: number;
  /** 原图像素高，用于按屏幕宽度换算展示高度 */
  height: number;
  /** 全局排序值，升序即阅读页从上到下的排列顺序 */
  sortOrder: number;
  /** 是否启用：只有启用的壁纸会展示在阅读页，并出现在阅读设置弹窗里 */
  enabled: boolean;
  /** 入库时间戳（毫秒） */
  createdAt: number;
};
