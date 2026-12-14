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
};

/** 卡片行属性：book 为条目数据，onPress 为整行点击，onPressMore 为"···"点击 */
export type ShelfBookRowProps = {
  book: ShelfBook;
  onPress: (book: ShelfBook) => void;
  onPressMore: (book: ShelfBook) => void;
};

/** 菜单属性：book 为 null 时不展示；onClose 关闭菜单；onDelete 交由书架页弹删除确认 */
export type BookMoreSheetProps = {
  book: ShelfBook | null;
  onClose: () => void;
  onDelete: (book: ShelfBook) => void;
};
