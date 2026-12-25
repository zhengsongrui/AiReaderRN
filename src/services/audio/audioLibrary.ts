/**
 * 音频库：音频管理页与设置页「缓存管理」的读写入口
 *
 * - 章节总句数不另建缓存层：直接复用 loadChapterLayout + countSentences，按需调用；
 * - 删除顺序统一为「先删文件（尽力而为）→ 再删数据库记录 → 同步取消对应队列任务」；
 * - 试听直接用共享层 ttsPlayerNative，与「音频播放」引擎同一入口。
 */
import { fs } from 'react-native-blob-util';

import {
  clearAllDownloads,
  deleteBookDownloads,
  deleteChapterDownloads,
  deleteSentenceDownload,
  findSentenceDownload,
  getAudioBookStats,
  listBookDownloads,
} from '../../db/audioDownloadRepo';
import type { AudioDownloadRecord } from '../../types/audio.types';
import type { ShelfBook } from '../../types/book.types';
import type { ParsedChapterSpan } from '../../types/parse.types';
import { getBookKey } from '../common/bookKey';
import { loadChapterLayout } from '../reader/chapterLayoutCache';
import { countSentences } from '../reader/readingAnchor';
import { createTtsError } from '../reader/tts/ttsErrors';
import {
  playLocalAudioFile,
  stopLocalPlayer,
} from '../reader/tts/ttsPlayerNative';
import {
  abortAll,
  cancelBookTasks,
  cancelChapterTasks,
  cancelSentenceTask,
} from './audioDownloadQueue';
import {
  buildAudioFilePath,
  removeBookAudioDir,
  removeFileQuietly,
} from './audioPaths';

/** 单本书的已下载记录与汇总占用；音频管理页与缓存管理共用 */
export type BookAudioOverview = {
  /** 已下载记录：按章节与句序升序 */
  records: AudioDownloadRecord[];
  /** 已下载句数 */
  downloaded: number;
  /** 占用字节数 */
  totalSize: number;
};

/** 读取一本书的已下载记录与汇总占用 */
export async function loadBookAudioOverview(
  bookKey: string,
): Promise<BookAudioOverview> {
  const records = await listBookDownloads(bookKey);
  const totalSize = records.reduce(
    (total, record) => total + record.fileSize,
    0,
  );
  return { records, downloaded: records.length, totalSize };
}

/** 计算一章总句数：按需排版，失败时抛出由页面显示「已下载 n 句」 */
export async function countChapterSentences(
  book: ShelfBook,
  chapter: ParsedChapterSpan,
): Promise<number> {
  const layout = await loadChapterLayout(book, chapter);
  return countSentences(layout);
}

/** 删除单句音频：删文件 → 删记录 → 取消该句队列任务 */
export async function deleteSentenceAudio(
  bookId: string,
  chapterStart: number,
  sentenceIndex: number,
): Promise<void> {
  const bookKey = getBookKey(bookId);
  cancelSentenceTask(bookId, chapterStart, sentenceIndex);
  const record = await findSentenceDownload(
    bookKey,
    chapterStart,
    sentenceIndex,
  );
  if (record) {
    await removeFileQuietly(
      buildAudioFilePath(
        bookKey,
        record.chapterStart,
        record.sentenceIndex,
        record.extension,
      ),
    );
  }
  await deleteSentenceDownload(bookKey, chapterStart, sentenceIndex);
}

/** 删除整章音频：删本章全部文件 → 删本章记录 → 取消本章队列任务 */
export async function deleteChapterAudio(
  bookId: string,
  chapterStart: number,
): Promise<void> {
  const bookKey = getBookKey(bookId);
  cancelChapterTasks(bookId, chapterStart);
  const records = await listBookDownloads(bookKey);
  await Promise.all(
    records
      .filter(record => record.chapterStart === chapterStart)
      .map(record =>
        removeFileQuietly(
          buildAudioFilePath(
            bookKey,
            record.chapterStart,
            record.sentenceIndex,
            record.extension,
          ),
        ),
      ),
  );
  await deleteChapterDownloads(bookKey, chapterStart);
}

/**
 * 删除一本书的全部音频：取消队列任务 → 删目录 → 删记录。
 * 音频管理页「清空本书」与删书联动都走这里。
 */
export async function deleteBookAudio(bookId: string): Promise<void> {
  const bookKey = getBookKey(bookId);
  cancelBookTasks(bookId);
  await removeBookAudioDir(bookKey);
  await deleteBookDownloads(bookKey);
}

/** 清空全部已下载音频：清空队列 → 逐本删目录 → 清空记录 */
export async function clearAllAudio(): Promise<void> {
  abortAll();
  const stats = await getAudioBookStats();
  await Promise.all(stats.map(stat => removeBookAudioDir(stat.bookKey)));
  await clearAllDownloads();
}

/**
 * 试听已下载的一句音频：先停掉上一次试听，再交给原生播放器。
 * 没有记录或文件不存在时抛 code 为 missing 的错误，由页面提示重新下载。
 */
export async function previewSentenceAudio(
  bookId: string,
  chapterStart: number,
  sentenceIndex: number,
): Promise<void> {
  const bookKey = getBookKey(bookId);
  const record = await findSentenceDownload(
    bookKey,
    chapterStart,
    sentenceIndex,
  );
  if (!record) {
    throw createTtsError('missing', '当前句没有已下载的音频');
  }
  const path = buildAudioFilePath(
    bookKey,
    record.chapterStart,
    record.sentenceIndex,
    record.extension,
  );
  if (!(await fs.exists(path))) {
    throw createTtsError('missing', '已下载的音频文件不存在，请重新下载');
  }
  // 先停掉上一次试听：旧播放以 cancelled 结束，由页面静默忽略
  await stopLocalPlayer();
  await playLocalAudioFile(path);
}

/** 停止当前试听：页面卸载或切到其他句子前调用，失败静默 */
export async function stopAudioPreview(): Promise<void> {
  await stopLocalPlayer();
}
