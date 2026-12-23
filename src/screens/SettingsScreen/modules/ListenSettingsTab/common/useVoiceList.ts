/**
 * 听书设置 · 音色列表加载 Hook
 *
 * - 统一 CloneTTS 与语气 TTS 两个表单的“有缓存直接展示、无缓存自动加载、手动刷新”逻辑。
 * - 解析函数由调用方传入并保持在模块级，保证 Hook 依赖稳定。
 * - 放在本模块 common/：只服务听书设置表单，按纯 TS 公共文件归档。
 */

import { useEffect, useState } from 'react';

import {
  getVoiceListCache,
  loadVoiceList,
  refreshVoiceList,
} from '../../../../../services/settings/ttsVoiceCache';

/** 音色列表加载状态 */
export type VoicesState = 'loading' | 'ready' | 'error';

/** 音色列表 Hook 返回值 */
export type VoiceListResult<T> = {
  /** 解析后的音色列表 */
  voices: T[];
  /** 加载状态 */
  state: VoicesState;
  /** 强制重新拉取列表；失败时保留原列表并置为 error */
  refresh: () => void;
};

/**
 * 按完整请求地址加载音色列表。
 *
 * @param url 完整请求地址（已包含 /api/voices 或 /voices 路径）
 * @param parse 原始响应解析函数：需保持模块级引用稳定
 */
export function useVoiceList<T>(
  url: string,
  parse: (data: unknown) => T[],
): VoiceListResult<T> {
  /** 远端音色列表 */
  const [voices, setVoices] = useState<T[]>([]);
  /** 音色列表加载状态 */
  const [state, setState] = useState<VoicesState>('loading');

  // 地址变化时取音色列表：有缓存直接展示（切换引擎返回不再请求），无缓存才自动拉取一次
  useEffect(() => {
    const cached = getVoiceListCache(url);
    if (cached) {
      setVoices(parse(cached));
      setState('ready');
      return undefined;
    }
    // active 用于丢弃地址变化 / 卸载后返回的旧结果
    let active = true;
    setState('loading');
    loadVoiceList(url)
      .then((data: unknown) => {
        if (!active) {
          return;
        }
        setVoices(parse(data));
        setState('ready');
      })
      .catch(() => {
        if (!active) {
          return;
        }
        setVoices([]);
        setState('error');
      });
    return () => {
      active = false;
    };
  }, [url, parse]);

  /** 手动刷新：强制重新请求；失败保留已有列表并给出提示 */
  const refresh = () => {
    setState('loading');
    refreshVoiceList(url)
      .then((data: unknown) => {
        setVoices(parse(data));
        setState('ready');
      })
      .catch(() => {
        setState('error');
      });
  };

  return { voices, state, refresh };
}
