/**
 * AI 精校 · 接口封装
 *
 * 对应 docs/AI精校接口文档.md 的 5 个接口：
 * 1. POST /novel/proofread            上传整本 UTF-8 纯文本并启动任务
 * 2. GET  /novel/proofread/status     进度（全局单任务，无需 jobId）
 * 3. POST /novel/proofread/stop       中止
 * 4. GET  /novel/proofread/files      结果文件列表（7 天留存）
 * 5. GET  /novel/proofread/file/:id   下载结果正文
 *
 * 约定：
 * - 不依赖 React 与数据库；只做请求、字段归一与错误归一。
 * - 错误统一抛 ProofreadApiError，message 可直接展示给用户；
 *   服务端返回的 error 字段优先，网络不可达 / 超时统一为「无法连接」。
 * - 上传请求体是 UTF-8 纯文本（非 JSON），AI 参数走三个 X-AI-* 请求头。
 */

import ReactNativeBlobUtil, { fs } from 'react-native-blob-util';

import {
  PROOFREAD_REQUEST_TIMEOUT_MS,
  PROOFREAD_SERVICE_NAME,
} from './proofread.constants';
import type {
  ProofreadAiParams,
  ProofreadFileItem,
  ProofreadJobSnapshot,
  ProofreadJobStatus,
  ProofreadStartResult,
} from './types/proofread.types';

/** 精校接口错误：message 可直接展示，status 为 HTTP 状态码（0 表示网络不可达 / 超时） */
export class ProofreadApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ProofreadApiError';
    this.status = status;
  }
}

/** 判断是否为精校接口错误 */
export function isProofreadApiError(
  error: unknown,
): error is ProofreadApiError {
  return error instanceof ProofreadApiError;
}

/** 精简版请求描述：避免依赖 DOM lib 的 RequestInit 类型 */
type RequestInitLite = {
  method: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
};

/** 原始响应：只保留状态码与文本体 */
type RawResponse = { status: number; text: string };

/** JSON 对象形态的响应体 */
type JsonRecord = Record<string, unknown>;

/** 拼服务地址与路径：服务地址末尾斜杠在调用前已规整，这里再兜一层 */
function buildUrl(serviceBaseUrl: string, path: string): string {
  return `${serviceBaseUrl.replace(/\/+$/, '')}${path}`;
}

/** 安全解析 JSON：非对象或解析失败返回 null */
function parseJson(text: string): JsonRecord | null {
  if (!text) {
    return null;
  }
  try {
    const parsed = JSON.parse(text) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as JsonRecord) : null;
  } catch {
    return null;
  }
}

/** 取可展示的错误文案：优先服务端 error 字段，否则回退通用文案 */
function readErrorMessage(text: string, status: number): string {
  const json = parseJson(text);
  const error = json?.error;
  if (typeof error === 'string' && error.length > 0) {
    return error;
  }
  return `${PROOFREAD_SERVICE_NAME}返回错误（HTTP ${status}）`;
}

/** 网络不可达 / 超时的统一文案 */
function networkErrorMessage(): string {
  return `无法连接 ${PROOFREAD_SERVICE_NAME}，请检查服务地址与网络`;
}

/**
 * 发请求并取回状态码与文本体。
 *
 * - 超时用 Promise.race 控制，避免依赖 AbortController 的类型声明。
 * - 任何异常（网络不可达 / 超时 / 中断）都归一为 ProofreadApiError(status = 0)。
 */
async function sendRequest(
  url: string,
  init: RequestInitLite,
): Promise<RawResponse> {
  const request = fetch(url, init).then(async response => ({
    status: response.status,
    text: await response.text(),
  }));
  // 超时后原请求仍可能 reject：提前挂空处理，避免未捕获的 Promise 拒绝
  request.catch(() => {});

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new ProofreadApiError(networkErrorMessage(), 0));
    }, PROOFREAD_REQUEST_TIMEOUT_MS);
  });

  try {
    return await Promise.race([request, timeout]);
  } catch (error) {
    if (isProofreadApiError(error)) {
      throw error;
    }
    throw new ProofreadApiError(networkErrorMessage(), 0);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

/** 数值字段归一：非数字一律回落 0 */
function toNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/** 任务状态归一：未知取值按 idle 处理 */
function parseJobStatus(value: unknown): ProofreadJobStatus {
  return value === 'running' ||
    value === 'done' ||
    value === 'cancelled' ||
    value === 'failed'
    ? value
    : 'idle';
}

/** 精校统计归一：只保留数值项；不是对象时返回 undefined */
function parseStats(value: unknown): Record<string, number> | undefined {
  if (!value || typeof value !== 'object') {
    return undefined;
  }
  const result: Record<string, number> = {};
  Object.entries(value as Record<string, unknown>).forEach(([key, raw]) => {
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      result[key] = raw;
    }
  });
  return result;
}

/** 进度快照归一：status 响应与 409 的 job 字段同构 */
function parseSnapshot(json: JsonRecord | null): ProofreadJobSnapshot {
  const snapshot: ProofreadJobSnapshot = {
    jobId: typeof json?.jobId === 'string' ? json.jobId : '',
    status: parseJobStatus(json?.status),
    doneChunks: toNumber(json?.doneChunks),
    totalChunks: toNumber(json?.totalChunks),
    percent: toNumber(json?.percent),
    elapsedMs: toNumber(json?.elapsedMs),
  };
  const stats = parseStats(json?.stats);
  if (stats) {
    snapshot.stats = stats;
  }
  if (typeof json?.failedChunks === 'number') {
    snapshot.failedChunks = json.failedChunks;
  }
  return snapshot;
}

/**
 * 上传整本 UTF-8 纯文本并启动精校任务。
 *
 * - `202` 返回 `{ kind: 'started', jobId, totalChunks }`；
 * - `409` 返回 `{ kind: 'busy', job }`（服务端全局单任务，带回当前进度快照）；
 * - 其余状态（400 / 413 等）抛 ProofreadApiError，文案取服务端 error 字段。
 */
export async function startProofread(params: {
  /** 精校服务地址（已规整，无末尾斜杠） */
  serviceBaseUrl: string;
  /** 客户端固定 ID */
  clientId: string;
  /** 原文件名：仅用于展示与下载头 */
  filename: string;
  /** 整本 UTF-8 纯文本 */
  text: string;
  /** AI 参数：来自选中的模型配置 */
  ai: ProofreadAiParams;
}): Promise<ProofreadStartResult> {
  const { serviceBaseUrl, clientId, filename, text, ai } = params;
  const query =
    `?clientId=${encodeURIComponent(clientId)}` +
    `&filename=${encodeURIComponent(filename)}`;
  const response = await sendRequest(
    buildUrl(serviceBaseUrl, `/novel/proofread${query}`),
    {
      method: 'POST',
      headers: {
        // 请求体不是 JSON，而是整本 UTF-8 纯文本
        'Content-Type': 'text/plain; charset=utf-8',
        'X-AI-Base-URL': ai.baseUrl,
        'X-AI-Key': ai.apiKey,
        'X-AI-Model': ai.modelName,
      },
      body: text,
    },
  );

  const json = parseJson(response.text);

  if (response.status === 202) {
    return {
      kind: 'started',
      jobId: typeof json?.jobId === 'string' ? json.jobId : '',
      totalChunks: toNumber(json?.totalChunks),
    };
  }

  if (response.status === 409) {
    // 已有任务在跑：直接带回的 job 快照展示进度，无需再查 status
    const job = parseSnapshot(
      json?.job && typeof json.job === 'object'
        ? (json.job as JsonRecord)
        : null,
    );
    return { kind: 'busy', job };
  }

  throw new ProofreadApiError(
    readErrorMessage(response.text, response.status),
    response.status,
  );
}

/**
 * 查询精校进度：全局单任务，无需传 jobId。
 * 无任务时服务端返回 `{ status: 'idle' }`，这里归一为完整的空快照。
 */
export async function getProofreadStatus(
  serviceBaseUrl: string,
): Promise<ProofreadJobSnapshot> {
  const response = await sendRequest(
    buildUrl(serviceBaseUrl, '/novel/proofread/status'),
    { method: 'GET' },
  );
  if (response.status !== 200) {
    throw new ProofreadApiError(
      readErrorMessage(response.text, response.status),
      response.status,
    );
  }
  return parseSnapshot(parseJson(response.text));
}

/**
 * 中止当前精校任务。
 * 服务端会立即停掉在途 AI 请求并删除任务目录；没有任务时返回 409。
 */
export async function stopProofread(serviceBaseUrl: string): Promise<void> {
  const response = await sendRequest(
    buildUrl(serviceBaseUrl, '/novel/proofread/stop'),
    { method: 'POST' },
  );
  if (response.status !== 200) {
    throw new ProofreadApiError(
      readErrorMessage(response.text, response.status),
      response.status,
    );
  }
}

/** 结果条目归一：字段缺失时回落默认值 */
function parseFileItem(row: JsonRecord): ProofreadFileItem {
  return {
    jobId: typeof row.jobId === 'string' ? row.jobId : '',
    filename: typeof row.filename === 'string' ? row.filename : '',
    size: toNumber(row.size),
    createdAt: toNumber(row.createdAt),
    expiresAt: toNumber(row.expiresAt),
  };
}

/** 读取该 clientId 的精校结果文件列表（只含已完成，按创建时间倒序） */
export async function listProofreadFiles(
  serviceBaseUrl: string,
  clientId: string,
): Promise<ProofreadFileItem[]> {
  const response = await sendRequest(
    buildUrl(
      serviceBaseUrl,
      `/novel/proofread/files?clientId=${encodeURIComponent(clientId)}`,
    ),
    { method: 'GET' },
  );
  if (response.status !== 200) {
    throw new ProofreadApiError(
      readErrorMessage(response.text, response.status),
      response.status,
    );
  }
  const json = parseJson(response.text);
  const files = json?.files;
  if (!Array.isArray(files)) {
    return [];
  }
  return files
    .filter(item => item && typeof item === 'object')
    .map(item => parseFileItem(item as JsonRecord));
}

/**
 * 下载精校结果并按 UTF-8 直接落盘到目标路径。
 *
 * 服务端响应即 `text/plain; charset=utf-8` 正文，无需二次转码；
 * 写入顺序固定为「先写 .part → 成功后重命名」，失败或失败状态都清理 .part。
 * @returns 落盘后的文件字节数
 */
export async function downloadProofreadFileTo(params: {
  serviceBaseUrl: string;
  clientId: string;
  jobId: string;
  /** 目标文件绝对路径（含 .txt 扩展名） */
  destPath: string;
}): Promise<number> {
  const { serviceBaseUrl, clientId, jobId, destPath } = params;
  const partPath = `${destPath}.part`;
  const url = buildUrl(
    serviceBaseUrl,
    `/novel/proofread/file/${encodeURIComponent(jobId)}` +
      `?clientId=${encodeURIComponent(clientId)}`,
  );

  try {
    // GET 不带请求头与请求体：与 audioFetch 的 GET 用法保持一致
    const task = ReactNativeBlobUtil.config({ path: partPath }).fetch(
      'GET',
      url,
    );
    const response = await task;
    const status = response?.respInfo?.status ?? 0;

    if (status === 404) {
      throw new ProofreadApiError('文件不存在或已过期', 404);
    }
    if (status < 200 || status >= 300) {
      throw new ProofreadApiError(
        `${PROOFREAD_SERVICE_NAME}返回错误（HTTP ${status}）`,
        status,
      );
    }

    await fs.mv(partPath, destPath);
    const stat = await fs.stat(destPath);
    return Number(stat.size ?? 0);
  } catch (error) {
    // 失败与被判为错误状态时都清掉半成品，避免留下脏文件
    await fs.unlink(partPath).catch(() => {});
    if (isProofreadApiError(error)) {
      throw error;
    }
    throw new ProofreadApiError(networkErrorMessage(), 0);
  }
}
