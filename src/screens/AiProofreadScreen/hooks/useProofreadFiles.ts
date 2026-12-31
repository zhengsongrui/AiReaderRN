/**
 * AI 精校页 · 结果文件 Hook
 *
 * - 拉取该 clientId 的精校结果列表（服务端留存 7 天）。
 * - 下载一条结果并导入书架：命名与重名避让由 proofreadImport 负责。
 * - 成功 / 失败统一用 Alert 提示（与书架页、本机精校提示风格一致）。
 */

import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import {
  listProofreadFiles,
  isProofreadApiError,
} from '../../../services/proofread/proofreadApi';
import { importProofreadResult } from '../../../services/proofread/proofreadImport';
import type { ProofreadFileItem } from '../../../services/proofread/types/proofread.types';
import type { ProofreadFilesApi } from '../types/proofread.types';

/** 取可展示的错误文案 */
function readErrorText(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : '操作失败，请稍后重试';
}

/**
 * 结果文件 Hook。
 * @param options.serviceBaseUrl 精校服务地址（来自配置快照）
 * @param options.clientId 客户端固定 ID
 * @param options.loaded 配置是否已加载：就绪后自动拉一次列表
 */
export function useProofreadFiles(options: {
  serviceBaseUrl: string;
  clientId: string;
  loaded: boolean;
}): ProofreadFilesApi {
  const { serviceBaseUrl, clientId, loaded } = options;

  // null 表示尚未拉到过结果，避免「空空如也」误提示
  const [files, setFiles] = useState<ProofreadFileItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  // 正在导入的 jobId：禁用该行按钮防重复
  const [importingJobId, setImportingJobId] = useState<string | null>(null);

  // 是否已完成首次自动拉取
  const fetchedRef = useRef(false);
  // 导入互斥标记：ref 防连点，state 驱动按钮文案
  const importingRef = useRef(false);
  // 刷新互斥标记
  const refreshingRef = useRef(false);

  // 配置就绪后自动拉一次结果列表（首次进入页面即可看到历史精校结果）
  useEffect(() => {
    if (!loaded || fetchedRef.current || !clientId) {
      return;
    }
    fetchedRef.current = true;
    let active = true;
    listProofreadFiles(serviceBaseUrl, clientId)
      .then(list => {
        if (active) {
          setFiles(list);
          setError(null);
        }
      })
      .catch(err => {
        if (active) {
          setError(readErrorText(err));
          setFiles([]);
        }
      });
    return () => {
      active = false;
    };
  }, [loaded, serviceBaseUrl, clientId]);

  /** 重新拉取结果列表 */
  const refresh = async () => {
    if (refreshingRef.current || !clientId) {
      return;
    }
    refreshingRef.current = true;
    setRefreshing(true);
    try {
      const list = await listProofreadFiles(serviceBaseUrl, clientId);
      setFiles(list);
      setError(null);
    } catch (err) {
      setError(readErrorText(err));
    } finally {
      refreshingRef.current = false;
      setRefreshing(false);
    }
  };

  /** 下载一条结果并导入书架 */
  const importFile = async (file: ProofreadFileItem) => {
    if (importingRef.current) {
      return;
    }
    importingRef.current = true;
    setImportingJobId(file.jobId);
    try {
      const created = await importProofreadResult({
        serviceBaseUrl,
        clientId,
        file,
      });
      Alert.alert('导入成功', `已导入《${created.name}》到书架`);
    } catch (err) {
      Alert.alert('导入失败', readErrorText(err));
      // 404 表示结果已过期：顺手刷新列表，避免列表里一直留着过期条目
      if (isProofreadApiError(err) && err.status === 404) {
        refresh().catch(() => {});
      }
    } finally {
      importingRef.current = false;
      setImportingJobId(null);
    }
  };

  return { files, error, refreshing, importingJobId, refresh, importFile };
}
