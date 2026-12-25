/**
 * 音频下载队列（单例，与 listenPlayer 同风格）
 *
 * - 串行：同一时刻只跑一个下载请求（与播放预取「避免服务端并发排队与显存压力」一致）。
 * - 状态只存在内存：排队中 / 下载中 / 已暂停 / 失败；下载完成写库后从队列移除。
 * - 任务身份：{ bookId, chapterStart, sentenceIndex }，bookKey 由 getBookKey 现算。
 * - 下载走共享层 audioFetch（请求构造与错误归一与播放缓存同一份），文件名交给 audioPaths。
 * - 暂停 / 继续 / 终止只影响本队列，不删除已下载的文件与记录。
 */
import { fs } from 'react-native-blob-util';

import {
  findSentenceDownload,
  listBookDownloads,
  upsertAudioDownload,
} from '../../db/audioDownloadRepo';
import type {
  AudioQueueItem,
  AudioQueueItemState,
  AudioQueueSnapshot,
} from '../../types/audio.types';
import type { ShelfBook } from '../../types/book.types';
import type { ParsedChapterSpan } from '../../types/parse.types';
import type { ParagraphLayout } from '../../types/reader.types';
import { getBookKey } from '../common/bookKey';
import { getListenSettings } from '../common/listenSettings';
import { loadChapterLayout } from '../reader/chapterLayoutCache';
import { countSentences, getSentenceText } from '../reader/readingAnchor';
import {
  startAudioFetch,
  type CancelableDownloadTask,
} from '../reader/tts/audioFetch';
import { getAudioSourceConfig } from '../reader/tts/engines';
import {
  buildAudioFilePath,
  buildPartFilePath,
  ensureBookAudioDir,
  removeFileQuietly,
} from './audioPaths';

/** 入队选项 */
export type EnqueueAudioOptions = {
  /** 重新生成：已有下载记录也重新下载并覆盖；默认跳过已下载 */
  force?: boolean;
};

/** 队列内部项：比对外快照多存句文本与取消控制字段 */
type QueueEntry = {
  /** 书籍路径（ShelfBook.id） */
  bookId: string;
  /** 书籍键：由 bookId 现算，落库与路径都用它 */
  bookKey: string;
  /** 章节起点 */
  chapterStart: number;
  /** 句序号 */
  sentenceIndex: number;
  /** 句文本：入队时取好，重试无需重新排版 */
  text: string;
  /** 当前状态 */
  state: AudioQueueItemState;
  /** 下载进度 0~1 */
  progress: number;
  /** 失败原因，仅 failed 有值 */
  error?: string;
  /** 尝试编号：开始下载时自增；暂停 / 终止 / 移除让旧尝试作废，结果直接丢弃 */
  attempt: number;
  /** 是否已从队列移除（终止下载 / 删除句章音频 / 下载完成） */
  removed: boolean;
  /** 底层下载任务：仅下载中可用，供取消 */
  task: CancelableDownloadTask | null;
};

/** 队列内全部项：按入队顺序串行处理 */
let entries: QueueEntry[] = [];

/** 是否正在跑串行循环 */
let running = false;

/** 修订号：仅在有句子下载完成并写库后自增，供页面刷新已下载列表 */
let revision = 0;

/** 当前快照：只在状态变化时重建，保证 useSyncExternalStore 引用稳定 */
let snapshot: AudioQueueSnapshot = buildSnapshot();

/** 快照订阅者 */
const listeners = new Set<() => void>();

/** 由内存队列构建对外快照（items 只暴露展示所需字段） */
function buildSnapshot(): AudioQueueSnapshot {
  const items: AudioQueueItem[] = entries.map(entry => ({
    bookId: entry.bookId,
    chapterStart: entry.chapterStart,
    sentenceIndex: entry.sentenceIndex,
    state: entry.state,
    progress: entry.progress,
    error: entry.error,
  }));
  const counts = { queued: 0, downloading: 0, paused: 0, failed: 0 };
  items.forEach(item => {
    counts[item.state] += 1;
  });
  return {
    items,
    counts,
    active: counts.queued + counts.downloading > 0,
    revision,
  };
}

/** 重建快照并通知订阅者 */
function emit(): void {
  snapshot = buildSnapshot();
  listeners.forEach(listener => listener());
}

/** 读取当前快照（引用稳定） */
export function getAudioQueueSnapshot(): AudioQueueSnapshot {
  return snapshot;
}

/** 订阅队列变化，返回取消订阅函数 */
export function subscribeAudioQueue(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 按任务身份查队列项 */
function findEntry(
  bookId: string,
  chapterStart: number,
  sentenceIndex: number,
): QueueEntry | undefined {
  return entries.find(
    entry =>
      entry.bookId === bookId &&
      entry.chapterStart === chapterStart &&
      entry.sentenceIndex === sentenceIndex,
  );
}

/** 已下载句子的「章起点_句序号」集合：非强制入队时据此跳过 */
async function loadDownloadedKeys(bookKey: string): Promise<Set<string>> {
  const records = await listBookDownloads(bookKey);
  return new Set(
    records.map(record => `${record.chapterStart}_${record.sentenceIndex}`),
  );
}

/**
 * 写入正式文件并写库：临时文件重命名 → 删旧扩展名文件 → 记录 upsert。
 * 失败时抛出，由调用方清理临时文件并标记失败。
 */
async function persistDownloadedFile(
  entry: QueueEntry,
  engineId: string,
  extension: string,
): Promise<void> {
  const partPath = buildPartFilePath(
    entry.bookKey,
    entry.chapterStart,
    entry.sentenceIndex,
  );
  const finalPath = buildAudioFilePath(
    entry.bookKey,
    entry.chapterStart,
    entry.sentenceIndex,
    extension,
  );
  // 重新生成可能覆盖同名文件：先删旧正式文件再重命名（失败时旧文件已被删，需要重新下载）
  const previous = await findSentenceDownload(
    entry.bookKey,
    entry.chapterStart,
    entry.sentenceIndex,
  );
  await removeFileQuietly(finalPath);
  await fs.mv(partPath, finalPath);
  // 扩展名变化（换了下载引擎）：删掉旧扩展名的文件，避免占用空间
  if (previous && previous.extension !== extension) {
    await removeFileQuietly(
      buildAudioFilePath(
        entry.bookKey,
        entry.chapterStart,
        entry.sentenceIndex,
        previous.extension,
      ),
    );
  }
  const stat = await fs.stat(finalPath);
  await upsertAudioDownload({
    bookKey: entry.bookKey,
    chapterStart: entry.chapterStart,
    sentenceIndex: entry.sentenceIndex,
    extension,
    engineId,
    fileSize: Number(stat.size ?? 0),
    createdAt: Date.now(),
  });
}

/** 把句文本之外的进度回调挂到下载任务上；任务不支持进度时静默跳过 */
function attachProgress(
  entry: QueueEntry,
  task: CancelableDownloadTask,
  isStale: () => boolean,
): void {
  if (typeof task.progress !== 'function') {
    return;
  }
  try {
    task.progress({ count: 20 }, (received, total) => {
      if (isStale() || total <= 0) {
        return;
      }
      entry.progress = Math.min(1, received / total);
      emit();
    });
  } catch {
    // 进度回调失败静默：不影响下载本身
  }
}

/** 执行一个下载任务：写临时文件 → 重命名 → 写库；状态变化通知订阅者 */
async function runEntry(entry: QueueEntry): Promise<void> {
  entry.attempt += 1;
  const attempt = entry.attempt;
  /** 本次尝试是否已作废（暂停 / 终止 / 移除） */
  const isStale = () => entry.removed || entry.attempt !== attempt;

  // 下载引擎与参数在开始下载时读取：切换引擎只影响之后的下载
  const settings = getListenSettings();
  const engineId = settings.downloadEngineId;
  const config = getAudioSourceConfig(engineId);
  const partPath = buildPartFilePath(
    entry.bookKey,
    entry.chapterStart,
    entry.sentenceIndex,
  );

  entry.state = 'downloading';
  entry.progress = 0;
  entry.error = undefined;
  entry.task = null;
  emit();

  try {
    await ensureBookAudioDir(entry.bookKey);
  } catch {
    if (!isStale()) {
      entry.state = 'failed';
      entry.error = '无法创建音频目录';
      emit();
    }
    return;
  }
  if (isStale()) {
    return;
  }

  const request = config.buildRequest(settings, entry.text);
  const handle = startAudioFetch(request, partPath, config.serviceName);
  entry.task = handle.task;
  if (handle.task) {
    attachProgress(entry, handle.task, isStale);
  }
  // 请求刚发出就被暂停 / 终止：取消底层任务，结果由下面的 isStale 分支丢弃
  if (isStale() && entry.task && typeof entry.task.cancel === 'function') {
    entry.task.cancel().catch(() => {});
  }

  try {
    await handle.promise;
  } catch (error) {
    entry.task = null;
    await removeFileQuietly(partPath);
    if (isStale()) {
      return;
    }
    entry.state = 'failed';
    entry.error =
      error instanceof Error && error.message ? error.message : '下载失败';
    emit();
    return;
  }
  entry.task = null;
  if (isStale()) {
    await removeFileQuietly(partPath);
    return;
  }

  try {
    await persistDownloadedFile(entry, engineId, config.extension);
  } catch {
    await removeFileQuietly(partPath);
    if (isStale()) {
      return;
    }
    entry.state = 'failed';
    entry.error = '保存音频文件失败';
    emit();
    return;
  }

  // 保存期间被终止 / 移除：文件与记录已写入，但队列项已丢弃，直接结束
  if (isStale()) {
    return;
  }
  // 完成：从队列移除并递增修订号，页面据此刷新已下载列表
  entry.removed = true;
  entries = entries.filter(item => item !== entry);
  revision += 1;
  emit();
}

/** 串行循环：取队首排队项依次执行，直到没有排队项 */
async function runNext(): Promise<void> {
  if (running) {
    return;
  }
  running = true;
  try {
    for (;;) {
      const entry = entries.find(
        item => item.state === 'queued' && !item.removed,
      );
      if (!entry) {
        return;
      }
      try {
        await runEntry(entry);
      } catch {
        // runEntry 内部已处理失败，这里兜底避免循环中断
      }
    }
  } finally {
    running = false;
  }
}

/** 按排版与句序号列表入队；已下载跳过（force 除外），已在队列的只复活失败项 */
async function enqueueWithLayout(
  book: ShelfBook,
  chapter: ParsedChapterSpan,
  layout: ParagraphLayout[],
  sentenceIndexes: number[],
  options: EnqueueAudioOptions,
): Promise<void> {
  const bookKey = getBookKey(book.id);
  const downloaded = options.force
    ? new Set<string>()
    : await loadDownloadedKeys(bookKey);
  let changed = false;

  sentenceIndexes.forEach(sentenceIndex => {
    const text = getSentenceText(layout, sentenceIndex);
    if (!text) {
      // 空句没有可合成内容，直接跳过
      return;
    }
    const downloadedKey = `${chapter.start}_${sentenceIndex}`;
    if (downloaded.has(downloadedKey)) {
      return;
    }
    const existing = findEntry(book.id, chapter.start, sentenceIndex);
    if (existing) {
      // 失败项重新入队；排队 / 下载 / 暂停中的沿用原状态
      if (existing.state === 'failed') {
        existing.state = 'queued';
        existing.error = undefined;
        existing.progress = 0;
        changed = true;
      }
      return;
    }
    entries.push({
      bookId: book.id,
      bookKey,
      chapterStart: chapter.start,
      sentenceIndex,
      text,
      state: 'queued',
      progress: 0,
      attempt: 0,
      removed: false,
      task: null,
    });
    changed = true;
  });

  if (changed) {
    emit();
    runNext().catch(() => {});
  }
}

/** 入队整章：跳过已下载句，空句跳过；返回前已开始串行下载 */
export async function enqueueChapter(
  book: ShelfBook,
  chapter: ParsedChapterSpan,
  options: EnqueueAudioOptions = {},
): Promise<void> {
  const layout = await loadChapterLayout(book, chapter);
  const total = countSentences(layout);
  const indexes: number[] = [];
  for (let index = 0; index < total; index += 1) {
    indexes.push(index);
  }
  await enqueueWithLayout(book, chapter, layout, indexes, options);
}

/** 入队指定句（下载所选 / 单句下载 / 重新生成） */
export async function enqueueSentences(
  book: ShelfBook,
  chapter: ParsedChapterSpan,
  sentenceIndexes: number[],
  options: EnqueueAudioOptions = {},
): Promise<void> {
  if (sentenceIndexes.length === 0) {
    return;
  }
  const layout = await loadChapterLayout(book, chapter);
  await enqueueWithLayout(book, chapter, layout, sentenceIndexes, options);
}

/** 全部暂停：排队项转已暂停；在途请求取消并作废（临时文件随后清理）；失败项保持不变 */
export function pauseAll(): void {
  let changed = false;
  entries.forEach(entry => {
    if (entry.state === 'queued') {
      entry.state = 'paused';
      changed = true;
      return;
    }
    if (entry.state === 'downloading') {
      // 作废本次尝试：runEntry 的结果会被丢弃，旧临时文件由它自己清理
      entry.attempt += 1;
      entry.state = 'paused';
      entry.progress = 0;
      const task = entry.task;
      entry.task = null;
      if (task && typeof task.cancel === 'function') {
        task.cancel().catch(() => {});
      }
      changed = true;
    }
  });
  if (changed) {
    emit();
  }
}

/** 全部继续：已暂停项重新排队并启动串行循环 */
export function resumeAll(): void {
  let changed = false;
  entries.forEach(entry => {
    if (entry.state === 'paused') {
      entry.state = 'queued';
      entry.progress = 0;
      changed = true;
    }
  });
  if (changed) {
    emit();
    runNext().catch(() => {});
  }
}

/** 全部重试：失败项重新排队 */
export function retryFailed(): void {
  let changed = false;
  entries.forEach(entry => {
    if (entry.state === 'failed') {
      entry.state = 'queued';
      entry.error = undefined;
      entry.progress = 0;
      changed = true;
    }
  });
  if (changed) {
    emit();
    runNext().catch(() => {});
  }
}

/** 重试单句失败项；不是失败项时忽略 */
export function retrySentence(
  bookId: string,
  chapterStart: number,
  sentenceIndex: number,
): void {
  const entry = findEntry(bookId, chapterStart, sentenceIndex);
  if (!entry || entry.state !== 'failed') {
    return;
  }
  entry.state = 'queued';
  entry.error = undefined;
  entry.progress = 0;
  emit();
  runNext().catch(() => {});
}

/** 继续单句暂停项；不是暂停项时忽略 */
export function resumeSentence(
  bookId: string,
  chapterStart: number,
  sentenceIndex: number,
): void {
  const entry = findEntry(bookId, chapterStart, sentenceIndex);
  if (!entry || entry.state !== 'paused') {
    return;
  }
  entry.state = 'queued';
  entry.progress = 0;
  emit();
  runNext().catch(() => {});
}

/** 丢弃满足条件的队列项：作废在途请求、清掉临时文件并通知订阅者 */
function dropEntries(predicate: (entry: QueueEntry) => boolean): void {
  const dropped = entries.filter(predicate);
  if (dropped.length === 0) {
    return;
  }
  entries = entries.filter(entry => !predicate(entry));
  dropped.forEach(entry => {
    entry.removed = true;
    entry.attempt += 1;
    const task = entry.task;
    entry.task = null;
    if (task && typeof task.cancel === 'function') {
      task.cancel().catch(() => {});
    }
    // 临时文件立即清理；在途请求残留的半截文件由 runEntry 结束后再清理一次
    removeFileQuietly(
      buildPartFilePath(entry.bookKey, entry.chapterStart, entry.sentenceIndex),
    );
  });
  emit();
}

/**
 * 终止下载：取消在途请求并清空队列（排队项、已暂停项、失败项全部丢弃，清理 .part）。
 * 已下载的文件与数据库记录保留；需要重新发起下载。
 */
export function abortAll(): void {
  dropEntries(() => true);
}

/** 取消一本书的全部队列任务：删除本书音频 / 删书时调用 */
export function cancelBookTasks(bookId: string): void {
  dropEntries(entry => entry.bookId === bookId);
}

/** 取消一章的队列任务：删除本章音频时调用 */
export function cancelChapterTasks(bookId: string, chapterStart: number): void {
  dropEntries(
    entry => entry.bookId === bookId && entry.chapterStart === chapterStart,
  );
}

/** 取消单句的队列任务：删除该句音频时调用 */
export function cancelSentenceTask(
  bookId: string,
  chapterStart: number,
  sentenceIndex: number,
): void {
  dropEntries(
    entry =>
      entry.bookId === bookId &&
      entry.chapterStart === chapterStart &&
      entry.sentenceIndex === sentenceIndex,
  );
}
