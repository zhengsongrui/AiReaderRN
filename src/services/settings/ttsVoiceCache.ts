/**
 * 设置页音色列表缓存
 *
 * - 按完整请求地址缓存最近一次成功且非空的音色数组：切换引擎返回设置页时直接复用，不重复请求。
 * - 手动刷新强制重新请求；请求失败时保留旧缓存，错误抛给调用方展示提示。
 * - 同一地址并发请求共用一次进行中的请求，避免重复网络往返。
 */

/** 成功且非空的音色列表缓存：key 为完整请求地址 */
const cache = new Map<string, unknown[]>();

/** 进行中的请求：同一地址并发调用共用同一次请求 */
const pending = new Map<string, Promise<unknown[]>>();

/** 请求音色列表并写入缓存：只缓存非空结果，空列表视为没有数据 */
async function requestVoiceList(url: string): Promise<unknown[]> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('获取音色列表失败');
  }
  const data: unknown = await response.json();
  if (!Array.isArray(data)) {
    throw new Error('音色列表格式不正确');
  }
  if (data.length > 0) {
    cache.set(url, data);
  }
  return data;
}

/** 读取缓存的音色列表；没有缓存返回 null */
export function getVoiceListCache(url: string): unknown[] | null {
  return cache.get(url) ?? null;
}

/** 手动刷新：强制请求并更新缓存；失败时保留旧缓存并把错误抛给调用方 */
export function refreshVoiceList(url: string): Promise<unknown[]> {
  const running = pending.get(url);
  if (running) {
    return running;
  }
  const task = requestVoiceList(url).finally(() => {
    pending.delete(url);
  });
  pending.set(url, task);
  return task;
}

/** 自动加载：有缓存直接返回，没有缓存才请求一次 */
export function loadVoiceList(url: string): Promise<unknown[]> {
  const cached = cache.get(url);
  if (cached) {
    return Promise.resolve(cached);
  }
  return refreshVoiceList(url);
}
