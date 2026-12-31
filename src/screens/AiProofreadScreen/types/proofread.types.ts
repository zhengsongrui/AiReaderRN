/**
 * AI 精校页类型
 *
 * - 只服务 AiProofreadScreen：Hook 返回值与提示文案结构。
 * - 服务层类型（模型 / 任务快照 / 结果文件）仍取自 services/proofread。
 */

import type {
  ProofreadFileItem,
  ProofreadJobSnapshot,
  ProofreadModel,
} from '../../../services/proofread/types/proofread.types';
import type { ShelfBook } from '../../../types/book.types';

/** 一条可展示的结果提示（成功 / 失败） */
export type ProofreadNotice = {
  ok: boolean;
  text: string;
};

/** 书籍选择区 Hook 返回值 */
export type ProofreadBooksState = {
  /** 书架书籍；null 表示首次扫描未完成 */
  books: ShelfBook[] | null;
  /** 当前选中的书 id；null 表示未选 */
  selectedId: string | null;
  /** 当前选中的书；未选或书已不在书架时返回 null */
  selectedBook: ShelfBook | null;
  /** 选择一本书 */
  selectBook: (book: ShelfBook) => void;
};

/** 任务 Hook 返回值 */
export type ProofreadJobApi = {
  /** 当前进度快照；null 表示尚无进度 */
  snapshot: ProofreadJobSnapshot | null;
  /** 正在发起开始请求：禁用按钮防重复 */
  starting: boolean;
  /** 正在发起停止请求：禁用按钮防重复 */
  stopping: boolean;
  /** 正在测试接口连通性：禁用测试按钮防重复 */
  testing: boolean;
  /** 任务相关提示（开始失败 / 已中止 / 任务失败） */
  jobNotice: ProofreadNotice | null;
  /** 测试接口的结果提示 */
  testNotice: ProofreadNotice | null;
  /** 开始精校：整本解码 + 上传 + 启动轮询 */
  start: (book: ShelfBook, model: ProofreadModel) => Promise<void>;
  /** 中止当前任务 */
  stop: () => Promise<void>;
  /** 测试接口：上传样本文本后立刻中止 */
  testModel: (model: ProofreadModel) => Promise<void>;
};

/** 结果文件 Hook 返回值 */
export type ProofreadFilesApi = {
  /** 结果文件列表；null 表示尚未拉到过 */
  files: ProofreadFileItem[] | null;
  /** 拉取失败文案；null 表示无错误 */
  error: string | null;
  /** 正在刷新列表 */
  refreshing: boolean;
  /** 正在导入的结果 jobId：禁用该行按钮防重复 */
  importingJobId: string | null;
  /** 重新拉取结果列表 */
  refresh: () => Promise<void>;
  /** 下载一条结果并导入书架 */
  importFile: (file: ProofreadFileItem) => Promise<void>;
};
