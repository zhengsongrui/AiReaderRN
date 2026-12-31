/**
 * AI 精校类型
 *
 * - 只服务精校分支模块（配置仓储 / 接口封装 / 配置状态 / 导入与页面）。
 * - 字段命名与 docs/AI精校接口文档.md 保持一致，便于对照排查。
 */

/** 一个 AI 模型配置：请求地址 / KEY / 模型名称 */
export type ProofreadModel = {
  /** 自增主键 */
  id: number;
  /** 模型名称，对应请求头 X-AI-Model */
  modelName: string;
  /** 请求地址，对应请求头 X-AI-Base-URL */
  baseUrl: string;
  /** API KEY，对应请求头 X-AI-Key；本地服务可为空 */
  apiKey: string;
  /** 创建时间（毫秒时间戳） */
  createdAt: number;
};

/** 模型草稿：新增 / 编辑表单使用，不含 id 与创建时间 */
export type ProofreadModelDraft = {
  modelName: string;
  baseUrl: string;
  apiKey: string;
};

/** 精校配置单行记录（数据库映射） */
export type ProofreadSettingsRecord = {
  /** 精校服务地址，如 http://127.0.0.1:8999 */
  serviceBaseUrl: string;
  /** 客户端固定 ID，仅允许 [A-Za-z0-9_-] */
  clientId: string;
  /** 上次选中的模型 id；0 表示未选择 */
  selectedModelId: number;
};

/** 精校配置公共状态快照 */
export type ProofreadConfigState = {
  /** 是否已从数据库加载过 */
  loaded: boolean;
  /** 精校服务地址 */
  serviceBaseUrl: string;
  /** 客户端固定 ID */
  clientId: string;
  /** 模型列表，按 id 升序 */
  models: ProofreadModel[];
  /** 上次选中的模型 id；0 表示未选择 */
  selectedModelId: number;
};

/** 任务状态：与服务端 status 字段同口径 */
export type ProofreadJobStatus =
  | 'idle'
  | 'running'
  | 'done'
  | 'cancelled'
  | 'failed';

/** 进度快照：status 接口返回，也是 409 响应里 job 字段的结构 */
export type ProofreadJobSnapshot = {
  jobId: string;
  status: ProofreadJobStatus;
  /** 已完成块数 */
  doneChunks: number;
  /** 总块数 */
  totalChunks: number;
  /** 进度百分比（25 即 25%） */
  percent: number;
  /** 已耗时（毫秒） */
  elapsedMs: number;
  /** 仅 done 时存在：服务端精校统计，原样透传 */
  stats?: Record<string, number>;
  /** 仅 done 时存在：AI 失败后回退原文的块数 */
  failedChunks?: number;
};

/** 结果文件列表条目（7 天内有效） */
export type ProofreadFileItem = {
  jobId: string;
  filename: string;
  /** 结果文件字节数 */
  size: number;
  /** 创建时间（毫秒时间戳） */
  createdAt: number;
  /** 过期时间（毫秒时间戳） */
  expiresAt: number;
};

/** 启动任务的返回：已启动，或服务端已有任务在跑（全局单任务） */
export type ProofreadStartResult =
  | { kind: 'started'; jobId: string; totalChunks: number }
  | { kind: 'busy'; job: ProofreadJobSnapshot };

/** 发起任务时需要的 AI 参数（来自选中的模型配置） */
export type ProofreadAiParams = {
  /** X-AI-Base-URL：OpenAI 兼容端点 */
  baseUrl: string;
  /** X-AI-Key：可为空字符串 */
  apiKey: string;
  /** X-AI-Model：模型名 */
  modelName: string;
};
