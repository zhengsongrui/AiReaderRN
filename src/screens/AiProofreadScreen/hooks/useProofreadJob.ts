/**
 * AI 精校页 · 任务 Hook
 *
 * - 开始精校：整本解码 → POST /novel/proofread → 拿到 jobId 后按 2.5s 轮询进度。
 * - 进度轮询：全局单任务无需 jobId；done / cancelled / failed / idle 都收敛停轮询；
 *   网络失败保留上次进度，连续失败 3 次才停止并提示。
 * - 停止精校：POST /novel/proofread/stop；409 表示已无任务，清掉本地进度。
 * - 测试接口（方案 A）：用内置样本文本发起真实任务，拿到 202 立刻 stop，
 *   能拿到 202 即判定「精校服务 + 该模型」可调通；409 时不打断他人任务。
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  getProofreadStatus,
  isProofreadApiError,
  startProofread,
  stopProofread,
} from '../../../services/proofread/proofreadApi';
import {
  PROOFREAD_POLL_INTERVAL_MS,
  PROOFREAD_POLL_MAX_FAILURES,
  PROOFREAD_TEST_FILENAME,
  PROOFREAD_TEST_SAMPLE,
} from '../../../services/proofread/proofread.constants';
import { normalizeServiceBaseUrl } from '../../../services/proofread/proofreadRules';
import type {
  ProofreadJobSnapshot,
  ProofreadModel,
} from '../../../services/proofread/types/proofread.types';
import { readBookText } from '../../../services/shelf/readBookText';
import type { ShelfBook } from '../../../types/book.types';
import type { ProofreadJobApi, ProofreadNotice } from '../types/proofread.types';

/** 取可展示的错误文案 */
function readErrorText(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : '操作失败，请稍后重试';
}

/** 服务地址或 clientId 不可用时的统一提示 */
const CONFIG_MISSING_TEXT = '请先在精校设置中配置服务地址与模型';

/**
 * 任务 Hook。
 * @param options.serviceBaseUrl 精校服务地址（来自配置快照）
 * @param options.clientId 客户端固定 ID
 * @param options.loaded 配置是否已加载：就绪后同步一次服务端状态
 * @param options.onDone 任务完成回调：用于刷新结果文件列表
 */
export function useProofreadJob(options: {
  serviceBaseUrl: string;
  clientId: string;
  loaded: boolean;
  onDone: () => void;
}): ProofreadJobApi {
  const { loaded } = options;

  // 当前进度快照：null 表示尚无进度
  const [snapshot, setSnapshot] = useState<ProofreadJobSnapshot | null>(null);
  const [starting, setStarting] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [testing, setTesting] = useState(false);
  const [jobNotice, setJobNotice] = useState<ProofreadNotice | null>(null);
  const [testNotice, setTestNotice] = useState<ProofreadNotice | null>(null);

  // 配置与回调镜像：定时器与异步回调统一读 ref，避免闭包捕获旧值
  const configRef = useRef({
    serviceBaseUrl: options.serviceBaseUrl,
    clientId: options.clientId,
  });
  configRef.current = {
    serviceBaseUrl: options.serviceBaseUrl,
    clientId: options.clientId,
  };
  const onDoneRef = useRef(options.onDone);
  onDoneRef.current = options.onDone;

  // 生命周期标记：卸载后所有异步回调不再改状态
  const aliveRef = useRef(true);
  // 轮询定时器句柄
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 轮询连续失败次数
  const failureRef = useRef(0);
  // 互斥标记：防止连点重复发起
  const startingRef = useRef(false);
  const stoppingRef = useRef(false);
  const testingRef = useRef(false);
  // 进入页面后是否已同步过一次服务端状态
  const syncedRef = useRef(false);
  // 轮询实现（在下面定义）；用 ref 持有以便定时器回调与开始流程统一调用
  const pollOnceRef = useRef<() => Promise<void>>(async () => {});

  /** 清掉待执行的轮询定时器 */
  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  /** 安排下一次轮询：用 setTimeout 链而非 setInterval，避免请求重叠 */
  const schedulePoll = useCallback(() => {
    pollTimerRef.current = setTimeout(() => {
      // 轮询实现内部已捕获全部异常，这里不需要再接 catch
      pollOnceRef.current();
    }, PROOFREAD_POLL_INTERVAL_MS);
  }, []);

  /** 查询一次进度并按状态决定是否继续轮询 */
  const pollOnce = useCallback(async () => {
    const base = normalizeServiceBaseUrl(configRef.current.serviceBaseUrl);
    if (!base) {
      return;
    }
    try {
      const next = await getProofreadStatus(base);
      if (!aliveRef.current) {
        return;
      }
      failureRef.current = 0;
      setSnapshot(next);
      if (next.status === 'running') {
        schedulePoll();
        return;
      }
      // 非 running 一律收敛：不再轮询
      stopPolling();
      if (next.status === 'done') {
        onDoneRef.current();
      } else if (next.status === 'failed') {
        setJobNotice({ ok: false, text: '精校任务失败，请重新发起' });
      } else if (next.status === 'cancelled') {
        setJobNotice({ ok: false, text: '精校任务已中止' });
      }
    } catch (error) {
      if (!aliveRef.current) {
        return;
      }
      failureRef.current += 1;
      // 网络抖动不立刻停轮询；连续失败达到上限才停止并提示
      if (failureRef.current >= PROOFREAD_POLL_MAX_FAILURES) {
        stopPolling();
        setJobNotice({ ok: false, text: readErrorText(error) });
        return;
      }
      schedulePoll();
    }
  }, [schedulePoll, stopPolling]);

  pollOnceRef.current = pollOnce;

  // 卸载清理：作废在途回调并清掉定时器
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      stopPolling();
    };
  }, [stopPolling]);

  // 配置就绪后同步一次服务端状态：服务端若已有任务（含其它设备发起的），直接展示进度
  useEffect(() => {
    if (!loaded || syncedRef.current) {
      return;
    }
    syncedRef.current = true;
    pollOnceRef.current();
  }, [loaded]);

  /** 开始精校：整本解码 → 上传启动 → 轮询进度 */
  const start = async (book: ShelfBook, model: ProofreadModel) => {
    if (startingRef.current) {
      return;
    }
    const base = normalizeServiceBaseUrl(configRef.current.serviceBaseUrl);
    const clientId = configRef.current.clientId;
    if (!base || !clientId) {
      setJobNotice({ ok: false, text: CONFIG_MISSING_TEXT });
      return;
    }

    startingRef.current = true;
    setStarting(true);
    setJobNotice(null);
    stopPolling();
    failureRef.current = 0;
    try {
      // 整本解码复用解析链路的编码识别，保证 GBK 等编码的源书上传不乱码
      const text = await readBookText(book);
      const result = await startProofread({
        serviceBaseUrl: base,
        clientId,
        filename: `${book.name}.txt`,
        text,
        ai: {
          baseUrl: model.baseUrl,
          apiKey: model.apiKey,
          modelName: model.modelName,
        },
      });
      if (!aliveRef.current) {
        return;
      }
      if (result.kind === 'started') {
        setSnapshot({
          jobId: result.jobId,
          status: 'running',
          doneChunks: 0,
          totalChunks: result.totalChunks,
          percent: 0,
          elapsedMs: 0,
        });
        schedulePoll();
        return;
      }
      // 服务端已有任务在跑：直接展示返回的进度快照，无需再查 status
      setSnapshot(result.job);
      setJobNotice({
        ok: false,
        text: '服务端已有精校任务进行中，已同步该任务进度',
      });
      if (result.job.status === 'running') {
        schedulePoll();
      }
    } catch (error) {
      if (aliveRef.current) {
        setJobNotice({ ok: false, text: readErrorText(error) });
      }
    } finally {
      startingRef.current = false;
      if (aliveRef.current) {
        setStarting(false);
      }
    }
  };

  /** 停止精校：成功后清空本地进度；409 表示已无任务，同样清空进度 */
  const stop = async () => {
    if (stoppingRef.current) {
      return;
    }
    const base = normalizeServiceBaseUrl(configRef.current.serviceBaseUrl);
    if (!base) {
      setJobNotice({ ok: false, text: CONFIG_MISSING_TEXT });
      return;
    }

    stoppingRef.current = true;
    setStopping(true);
    try {
      await stopProofread(base);
      stopPolling();
      setSnapshot(null);
      setJobNotice({ ok: true, text: '已中止精校' });
    } catch (error) {
      stopPolling();
      // 409：当前没有正在精校的任务，清掉本地进度避免界面一直是「精校中」
      if (isProofreadApiError(error) && error.status === 409) {
        setSnapshot(null);
      }
      if (aliveRef.current) {
        setJobNotice({ ok: false, text: readErrorText(error) });
      }
    } finally {
      stoppingRef.current = false;
      if (aliveRef.current) {
        setStopping(false);
      }
    }
  };

  /** 测试接口连通性：样本文本发起真实任务，202 后立刻中止 */
  const testModel = async (model: ProofreadModel) => {
    if (testingRef.current) {
      return;
    }
    const base = normalizeServiceBaseUrl(configRef.current.serviceBaseUrl);
    const clientId = configRef.current.clientId;
    if (!base || !clientId) {
      setTestNotice({ ok: false, text: CONFIG_MISSING_TEXT });
      return;
    }

    testingRef.current = true;
    setTesting(true);
    setTestNotice(null);
    try {
      const result = await startProofread({
        serviceBaseUrl: base,
        clientId,
        filename: PROOFREAD_TEST_FILENAME,
        text: PROOFREAD_TEST_SAMPLE,
        ai: {
          baseUrl: model.baseUrl,
          apiKey: model.apiKey,
          modelName: model.modelName,
        },
      });
      if (!aliveRef.current) {
        return;
      }
      if (result.kind === 'busy') {
        // 服务端已有任务：不打断他人任务，只同步进度并提示
        setSnapshot(result.job);
        setTestNotice({
          ok: false,
          text: '服务端已有精校任务进行中，请等待完成后再测试',
        });
        return;
      }
      // 202 已受理即可判定服务与模型参数可调通；立刻中止，删掉任务目录避免排队与消耗 token
      try {
        await stopProofread(base);
      } catch {
        // 中止失败不影响测试结论：202 已经拿到
      }
      if (aliveRef.current) {
        setTestNotice({ ok: true, text: `精校接口可调通（${model.modelName}）` });
      }
    } catch (error) {
      if (aliveRef.current) {
        setTestNotice({ ok: false, text: readErrorText(error) });
      }
    } finally {
      testingRef.current = false;
      if (aliveRef.current) {
        setTesting(false);
      }
    }
  };

  return {
    snapshot,
    starting,
    stopping,
    testing,
    jobNotice,
    testNotice,
    start,
    stop,
    testModel,
  };
}
