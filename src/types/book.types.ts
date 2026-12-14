/**
 * 书籍基础类型
 *
 * - 书架条目与文本编码，被书架、导航、解析与阅读页共同引用。
 * - 仅声明数据结构，不含运行时代码，放在最外层公共 types。
 */

/** 一条书架条目渲染所需的最小字段（V03-1 由私有目录扫描生成） */
export type ShelfBook = {
  /** 条目唯一标识：私有文件绝对路径，虚拟列表 key 用 */
  id: string;
  /** 书名 */
  name: string;
  /** 大小（展示用文本，如 "2.3 MB"） */
  sizeText: string;
};

/** 本次支持的文本编码 */
export type BookEncoding = 'utf8' | 'gb18030' | 'utf16le' | 'utf16be';
