/**
 * 书架页类型（按业务聚合）
 *
 * - 书架数据 Hook 返回值与书架条目相关组件属性。
 * - 只服务 ShelfScreen，因此放在页面内的 types 目录。
 */

import type { ShelfBook } from '../../../types/book.types';

/** 书架数据 Hook 的返回值 */
export type ShelfBooksResult = {
  /** 书架列表；null 表示首次扫描未完成 */
  books: ShelfBook[] | null;
  /** 是否正在复制导入：用于禁用按钮并显示反馈 */
  importing: boolean;
  /** 导入一本小说；用户取消时不做任何事 */
  importBook: () => Promise<void>;
  /** 删除指定书籍并刷新列表 */
  removeBook: (book: ShelfBook) => Promise<void>;
  /** 重新扫描目录刷新列表：供本机精校生成新书后调用 */
  refreshBooks: () => Promise<void>;
};

/** 本机精校 Hook 的返回值 */
export type ShelfPolishState = {
  /** 正在精校的书 id；null 表示当前没有精校任务 */
  polishingId: string | null;
  /** 精校进度 0-1：用于行内百分比与进度条，无任务时为 0 */
  polishProgress: number;
  /** 对指定书籍执行本机精校并另存新书 */
  polishBook: (book: ShelfBook) => Promise<void>;
  /** 取消正在进行的精校；没有任务时调用无副作用 */
  cancelPolish: () => void;
};

/** 卡片行属性：book 为条目数据，onPress 为整行点击，onPressMore 为"···"点击 */
export type ShelfBookRowProps = {
  book: ShelfBook;
  onPress: (book: ShelfBook) => void;
  onPressMore: (book: ShelfBook) => void;
  /** 这本书是否正在本机精校：可选，默认 false，不影响其它行 */
  polishing?: boolean;
  /** 精校进度 0-1：polishing 为 true 时用于行内百分比与进度条 */
  polishProgress?: number;
  /** 取消本机精校：可选，polishing 为 true 时行内展示取消入口 */
  onCancelPolish?: () => void;
};

/** 菜单属性：book 为 null 时不展示；onClose 关闭菜单；onDelete 交由书架页弹删除确认；onPolish 执行本机精校；onAiProofread 跳 AI 精校页 */
export type BookMoreSheetProps = {
  book: ShelfBook | null;
  onClose: () => void;
  onDelete: (book: ShelfBook) => void;
  onPolish: (book: ShelfBook) => void;
  /** AI精校：跳转 AI 精校页并预选该书 */
  onAiProofread: (book: ShelfBook) => void;
};
