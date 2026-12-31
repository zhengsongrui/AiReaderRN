/**
 * AI 精校接口封装单元测试
 *
 * 覆盖：五个接口的 URL / 方法 / 请求头 / 请求体、202 / 409 / 400 / 404 / 413 的归一、
 * 网络失败文案，以及下载时「先写 .part 再重命名、失败清理 .part」的顺序约定。
 */

import ReactNativeBlobUtil, { fs } from 'react-native-blob-util';

import {
  downloadProofreadFileTo,
  getProofreadStatus,
  isProofreadApiError,
  listProofreadFiles,
  startProofread,
  stopProofread,
} from '../src/services/proofread/proofreadApi';

/** fetch 桩：每个用例重新赋值 */
const globalWithFetch = globalThis as unknown as { fetch: jest.Mock };

/** blob-util 的 config 与 fs 方法收窄为 jest.Mock */
const mockedBlob = ReactNativeBlobUtil as unknown as { config: jest.Mock };
const mockedFs = fs as unknown as {
  mv: jest.Mock;
  stat: jest.Mock;
  unlink: jest.Mock;
};

/** 本地下载任务桩的返回值 */
let blobFetchMock: jest.Mock;

/** 构造 JSON 响应 */
function jsonResponse(status: number, body: unknown) {
  return Promise.resolve({
    status,
    text: () => Promise.resolve(body === undefined ? '' : JSON.stringify(body)),
  });
}

/** 一次发起任务所需的固定参数 */
const START_PARAMS = {
  serviceBaseUrl: 'http://127.0.0.1:8999',
  clientId: 'pr_abc123',
  filename: '斗破苍穹.txt',
  text: '第一章 起始\n正文内容',
  ai: {
    baseUrl: 'http://127.0.0.1:1234/v1',
    apiKey: 'lm-studio',
    modelName: 'qwen/qwen3-1.7b',
  },
};

beforeEach(() => {
  globalWithFetch.fetch = jest.fn();
  blobFetchMock = jest.fn(async () => ({ respInfo: { status: 200 } }));
  mockedBlob.config.mockReset();
  mockedBlob.config.mockReturnValue({ fetch: blobFetchMock });
  mockedFs.mv.mockReset();
  mockedFs.stat.mockReset();
  mockedFs.unlink.mockReset();
  mockedFs.mv.mockResolvedValue(undefined);
  mockedFs.stat.mockResolvedValue({ size: 1234 });
  mockedFs.unlink.mockResolvedValue(undefined);
});

test('启动任务 202：纯文本请求体 + 三个 X-AI 请求头，返回 jobId 与总块数', async () => {
  globalWithFetch.fetch.mockReturnValue(
    jsonResponse(202, { jobId: '20261231-081800-ab12', totalChunks: 12 }),
  );

  const result = await startProofread(START_PARAMS);

  expect(result).toEqual({
    kind: 'started',
    jobId: '20261231-081800-ab12',
    totalChunks: 12,
  });

  const [url, init] = globalWithFetch.fetch.mock.calls[0];
  expect(String(url)).toContain('/novel/proofread?');
  expect(String(url)).toContain('clientId=pr_abc123');
  // 文件名需 URL 编码
  expect(String(url)).toContain(`filename=${encodeURIComponent('斗破苍穹.txt')}`);
  expect(init.method).toBe('POST');
  expect(init.headers).toEqual({
    'Content-Type': 'text/plain; charset=utf-8',
    'X-AI-Base-URL': 'http://127.0.0.1:1234/v1',
    'X-AI-Key': 'lm-studio',
    'X-AI-Model': 'qwen/qwen3-1.7b',
  });
  // 请求体就是整本纯文本，不是 JSON
  expect(init.body).toBe(START_PARAMS.text);
});

test('启动任务 409：归为 busy 并带回当前任务进度快照', async () => {
  globalWithFetch.fetch.mockReturnValue(
    jsonResponse(409, {
      error: '已有精校任务进行中',
      job: {
        jobId: 'job-running',
        status: 'running',
        doneChunks: 3,
        totalChunks: 12,
        percent: 25,
        elapsedMs: 12345,
      },
    }),
  );

  const result = await startProofread(START_PARAMS);

  expect(result.kind).toBe('busy');
  if (result.kind === 'busy') {
    expect(result.job.jobId).toBe('job-running');
    expect(result.job.percent).toBe(25);
    expect(result.job.status).toBe('running');
  }
});

test('启动任务 400 / 413：错误文案取服务端 error 字段，并带上状态码', async () => {
  globalWithFetch.fetch.mockReturnValue(
    jsonResponse(400, { error: '缺少或非法的请求头 X-AI-Model' }),
  );
  await expect(startProofread(START_PARAMS)).rejects.toMatchObject({
    message: '缺少或非法的请求头 X-AI-Model',
    status: 400,
  });

  globalWithFetch.fetch.mockReturnValue(
    jsonResponse(413, { error: '请求体超过上限（20mb）' }),
  );
  await expect(startProofread(START_PARAMS)).rejects.toMatchObject({
    message: '请求体超过上限（20mb）',
    status: 413,
  });
});

test('网络不可达：统一为「无法连接」文案且 status 为 0', async () => {
  globalWithFetch.fetch.mockRejectedValue(new Error('network down'));

  let error: unknown;
  try {
    await startProofread(START_PARAMS);
  } catch (err) {
    error = err;
  }

  expect(isProofreadApiError(error)).toBe(true);
  expect(error).toMatchObject({ status: 0 });
  expect((error as Error).message).toContain('无法连接');
});

test('进度查询：running 原样透传；idle 归一为完整空快照', async () => {
  globalWithFetch.fetch.mockReturnValue(
    jsonResponse(200, {
      jobId: 'job-1',
      status: 'running',
      doneChunks: 3,
      totalChunks: 12,
      percent: 25,
      elapsedMs: 12345,
    }),
  );

  const running = await getProofreadStatus('http://127.0.0.1:8999');
  expect(running.status).toBe('running');
  expect(running.percent).toBe(25);
  expect(String(globalWithFetch.fetch.mock.calls[0][0])).toBe(
    'http://127.0.0.1:8999/novel/proofread/status',
  );

  globalWithFetch.fetch.mockReturnValue(jsonResponse(200, { status: 'idle' }));
  const idle = await getProofreadStatus('http://127.0.0.1:8999');
  expect(idle).toEqual({
    jobId: '',
    status: 'idle',
    doneChunks: 0,
    totalChunks: 0,
    percent: 0,
    elapsedMs: 0,
  });
});

test('中止任务：200 成功；409 抛出「当前没有正在精校的任务」', async () => {
  globalWithFetch.fetch.mockReturnValue(
    jsonResponse(200, { status: 'cancelled' }),
  );
  await expect(stopProofread('http://127.0.0.1:8999')).resolves.toBeUndefined();
  const [url, init] = globalWithFetch.fetch.mock.calls[0];
  expect(String(url)).toBe('http://127.0.0.1:8999/novel/proofread/stop');
  expect(init.method).toBe('POST');

  globalWithFetch.fetch.mockReturnValue(
    jsonResponse(409, { error: '当前没有正在精校的任务' }),
  );
  await expect(stopProofread('http://127.0.0.1:8999')).rejects.toMatchObject({
    message: '当前没有正在精校的任务',
    status: 409,
  });
});

test('文件列表：带上 clientId 查询参数并归一每个条目', async () => {
  globalWithFetch.fetch.mockReturnValue(
    jsonResponse(200, {
      files: [
        {
          jobId: 'job-1',
          filename: '斗破苍穹.txt',
          size: 1342177,
          createdAt: 1767164280000,
          expiresAt: 1767769080000,
        },
      ],
    }),
  );

  const files = await listProofreadFiles('http://127.0.0.1:8999', 'pr_abc123');

  expect(files).toEqual([
    {
      jobId: 'job-1',
      filename: '斗破苍穹.txt',
      size: 1342177,
      createdAt: 1767164280000,
      expiresAt: 1767769080000,
    },
  ]);
  expect(String(globalWithFetch.fetch.mock.calls[0][0])).toBe(
    'http://127.0.0.1:8999/novel/proofread/files?clientId=pr_abc123',
  );
});

test('下载结果：先写 .part 再重命名为目标文件，返回文件大小', async () => {
  const size = await downloadProofreadFileTo({
    serviceBaseUrl: 'http://127.0.0.1:8999',
    clientId: 'pr_abc123',
    jobId: 'job-1',
    destPath: '/mock/documents/books/斗破苍穹_AI精校版.txt',
  });

  expect(size).toBe(1234);
  // 下载先写到 .part，再由 fs.mv 改名为正式文件
  expect(mockedBlob.config).toHaveBeenCalledWith({
    path: '/mock/documents/books/斗破苍穹_AI精校版.txt.part',
  });
  expect(mockedFs.mv).toHaveBeenCalledWith(
    '/mock/documents/books/斗破苍穹_AI精校版.txt.part',
    '/mock/documents/books/斗破苍穹_AI精校版.txt',
  );
  expect(mockedFs.unlink).not.toHaveBeenCalled();
  // 下载地址带 clientId
  const [method, url] = blobFetchMock.mock.calls[0];
  expect(method).toBe('GET');
  expect(String(url)).toBe(
    'http://127.0.0.1:8999/novel/proofread/file/job-1?clientId=pr_abc123',
  );
});

test('下载结果 404：抛出「文件不存在或已过期」并清理 .part', async () => {
  blobFetchMock.mockResolvedValue({ respInfo: { status: 404 } });

  await expect(
    downloadProofreadFileTo({
      serviceBaseUrl: 'http://127.0.0.1:8999',
      clientId: 'pr_abc123',
      jobId: 'job-1',
      destPath: '/mock/documents/books/book_AI精校版.txt',
    }),
  ).rejects.toMatchObject({ message: '文件不存在或已过期', status: 404 });

  expect(mockedFs.unlink).toHaveBeenCalledWith(
    '/mock/documents/books/book_AI精校版.txt.part',
  );
  expect(mockedFs.mv).not.toHaveBeenCalled();
});

test('下载网络失败：清理 .part 并归一为「无法连接」', async () => {
  blobFetchMock.mockRejectedValue(new Error('socket hang up'));

  await expect(
    downloadProofreadFileTo({
      serviceBaseUrl: 'http://127.0.0.1:8999',
      clientId: 'pr_abc123',
      jobId: 'job-1',
      destPath: '/mock/documents/books/book_AI精校版.txt',
    }),
  ).rejects.toMatchObject({ status: 0 });

  expect(mockedFs.unlink).toHaveBeenCalled();
});
