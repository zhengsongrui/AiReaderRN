/**
 * 本机精校 · 分片调度器
 *
 * - 规则按「字符批 / 行批」切片执行，每片结束让出主线程，
 *   避免整段长任务占满 JS 线程导致页面卡死（大文件精校的核心保障）。
 * - 让出默认用 setTimeout(0)，单元测试可注入即时实现，便于验证分片行为。
 * - 统一负责全局进度上报与取消检查，规则本身不再关心切片。
 */

import type {
  PolishRunContext,
  PolishRunHooks,
  PolishStage,
} from './types/polish.types';

/** 每次同步处理的字符数上限：32KB 级别，保证单片耗时可以被忽略 */
export const POLISH_SLICE_CHARS = 32 * 1024;

/** 每次同步处理的行数上限：短行很多时按行数兜底分片 */
export const POLISH_SLICE_LINES = 2000;

/** 本机精校被调用方主动取消（例如用户点行内「取消」） */
export class PolishCancelledError extends Error {
  constructor() {
    super('本机精校已取消');
    this.name = 'PolishCancelledError';
  }
}

/** 默认让出方式：setTimeout 0 交还事件循环，让触摸与渲染有机会插队 */
function defaultYieldToUI(): Promise<void> {
  return new Promise(resolve => {
    setTimeout(resolve, 0);
  });
}

/** 把进度夹到 0-1，避免调用方传入越界值 */
function clamp01(value: number): number {
  if (value < 0) {
    return 0;
  }
  if (value > 1) {
    return 1;
  }
  return value;
}

/** 解析运行钩子；未传的项用默认实现补齐 */
export function createRunContext(
  hooks: PolishRunHooks = {},
): PolishRunContext {
  return {
    yieldToUI: hooks.yieldToUI ?? defaultYieldToUI,
    reportProgress: value => hooks.onProgress?.(clamp01(value)),
    ensureActive: () => {
      if (hooks.isCancelled?.()) {
        throw new PolishCancelledError();
      }
    },
  };
}

/** 把阶段内部的完成比例换算成全局进度 */
function stageProgress(
  stage: PolishStage,
  done: number,
  total: number,
): number {
  // 最后一片直接用阶段终点，避免浮点误差算出比阶段终点略大的值而让进度回退
  if (done >= total) {
    return stage.to;
  }
  return stage.from + ((stage.to - stage.from) * done) / Math.max(total, 1);
}

/**
 * 按字符把整段文本切片喂给回调。
 *
 * 用于需要跨块状态的流式规则（清洗与切行）：切点避开代理对中间，
 * 因此回调收到的块不会把 emoji 等字符劈成两半。
 */
export async function sliceTextChunks(
  text: string,
  stage: PolishStage,
  ctx: PolishRunContext,
  onChunk: (chunk: string) => void,
): Promise<void> {
  let offset = 0;

  while (offset < text.length) {
    ctx.ensureActive();

    let end = Math.min(offset + POLISH_SLICE_CHARS, text.length);
    if (end < text.length) {
      const code = text.charCodeAt(end - 1);
      // 切点前是高位代理时把该字符留到下一块
      if (code >= 0xd800 && code <= 0xdbff) {
        end -= 1;
      }
    }
    if (end <= offset) {
      end = offset + 1;
    }

    onChunk(text.slice(offset, end));
    offset = end;

    ctx.reportProgress(stageProgress(stage, offset, text.length));
    await ctx.yieldToUI();
  }

  ctx.reportProgress(stage.to);
}

/** 按行切片喂给回调：行数或字符数达到预算就让出主线程 */
export async function sliceLines(
  lines: string[],
  stage: PolishStage,
  ctx: PolishRunContext,
  onLine: (line: string, index: number) => void,
): Promise<void> {
  ctx.ensureActive();

  let chars = 0;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    onLine(line, index);
    chars += line.length;

    // 行数或字符数触顶：先让出主线程，再检查是否已被取消
    if ((index + 1) % POLISH_SLICE_LINES === 0 || chars >= POLISH_SLICE_CHARS) {
      chars = 0;
      ctx.reportProgress(stageProgress(stage, index + 1, lines.length));
      await ctx.yieldToUI();
      ctx.ensureActive();
    }
  }

  ctx.reportProgress(stage.to);
}
