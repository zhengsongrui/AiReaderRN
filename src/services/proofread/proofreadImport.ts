/**
 * AI 精校 · 结果导入书架
 *
 * - 下载精校结果并写入 books 私有目录：命名 {原名去 .txt}_AI精校版.txt，
 *   重名由 getTargetPath 追加序号避让，不覆盖原书与旧精校版。
 * - 不写数据库：新书由书架页重新扫描后出现（与导入 / 本机精校同一路径）。
 * - 失败清理：下载失败（含 404 已过期）删除目标半成品，不留下脏条目。
 */

import { fs } from 'react-native-blob-util';

import type { ShelfBook } from '../../types/book.types';
import { getBookKey } from '../common/bookKey';
import { ensureBooksDir, getTargetPath } from '../shelf/booksDir';
import { formatFileSize } from '../shelf/formatFileSize';
import { downloadProofreadFileTo } from './proofreadApi';
import { PROOFREAD_SUFFIX } from './proofread.constants';
import type { ProofreadFileItem } from './types/proofread.types';

/** 无文件名时的兜底名：避免出现空目录项或仅剩后缀的文件名 */
const FALLBACK_BASE_NAME = 'AI精校结果';

/**
 * 推导导入书架后的文件名：原文件名去 .txt 后缀 + 精校后缀。
 * @param filename 结果条目里的原文件名（可能带 / 不带 .txt）
 */
export function buildProofreadBookFileName(filename: string): string {
  const baseName = (filename || FALLBACK_BASE_NAME).replace(/\.txt$/i, '');
  return `${baseName}${PROOFREAD_SUFFIX}.txt`;
}

/**
 * 下载一条精校结果并导入书架。
 *
 * @returns 新书条目（尚未解析，由书架页决定何时启动解析）
 * @throws ProofreadApiError 下载失败或结果已过期（404）时抛出
 */
export async function importProofreadResult(params: {
  /** 精校服务地址（已规整） */
  serviceBaseUrl: string;
  /** 客户端固定 ID */
  clientId: string;
  /** 结果文件条目（来自 files 接口） */
  file: ProofreadFileItem;
}): Promise<ShelfBook> {
  const { serviceBaseUrl, clientId, file } = params;
  await ensureBooksDir();
  const target = await getTargetPath(buildProofreadBookFileName(file.filename));

  let size = 0;
  try {
    size = await downloadProofreadFileTo({
      serviceBaseUrl,
      clientId,
      jobId: file.jobId,
      destPath: target,
    });
  } catch (error) {
    // 下载失败时清掉可能的半成品，避免书架出现打不开的条目
    await fs.unlink(target).catch(() => {});
    throw error;
  }

  return {
    id: target,
    // 书名沿用书架规则：新文件名去 .txt
    name: getBookKey(target),
    sizeText: formatFileSize(size),
  };
}
