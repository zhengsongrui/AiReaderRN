/**
 * 阅读操作入口业务类型
 *
 * - 阅读页底部操作栏（目录 / 书签 / 设置 / 听书 / 更多入口）的属性。
 * - 只负责展示与向上抛点击，不持有抽屉、章节、书签或设置状态。
 */

/** 底部操作栏属性 */
export type ReaderActionBarProps = {
  /** 是否显示；收起时容器不拦截正文点击 */
  visible: boolean;
  /** 底部安全区高度：栏内按钮据此避开手势条，栏背景仍铺满到屏幕底边 */
  bottomInset: number;
  /** 点击“目录”入口 */
  onPressCatalog: () => void;
  /** 当前可视句是否已收藏 */
  bookmarked: boolean;
  /** 点击书签入口：未收藏时新增，已收藏时删除 */
  onPressBookmark: () => void;
  /** 点击“阅读设置”入口，打开外观设置弹窗 */
  onPressSettings: () => void;
  /** 点击“听书”入口：进入听书模式 */
  onPressListen: () => void;
  /** 点击“更多”面板里的“音频下载”入口：进入本书音频管理页 */
  onPressAudioDownload: () => void;
};
