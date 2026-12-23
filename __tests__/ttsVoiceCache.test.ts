/**
 * 设置页音色列表缓存单元测试
 *
 * 覆盖：有缓存不再请求、无缓存才自动请求、手动刷新强制请求并更新缓存、
 *       失败保留旧缓存、空结果不写入缓存、同地址并发共用一次请求。
 * 网络用 global.fetch 桩替换，不发起真实请求。
 */

import {
  getVoiceListCache,
  loadVoiceList,
  refreshVoiceList,
} from '../src/services/settings/ttsVoiceCache';

/** 构造成功的响应桩 */
function okResponse(data: unknown): { ok: boolean; json: () => Promise<unknown> } {
  return { ok: true, json: async () => data };
}

/** fetch 桩 */
const mockFetch = jest.fn();

beforeEach(() => {
  mockFetch.mockReset();
  // 用桩替换全局 fetch，测试只验证缓存行为，不发真实请求
  (globalThis as unknown as { fetch: jest.Mock }).fetch = mockFetch;
});

test('无缓存时自动请求并写入缓存，有缓存时不再请求', async () => {
  const list = [{ id: 'malele_3', name: '乐乐3' }];
  mockFetch.mockResolvedValueOnce(okResponse(list));

  const first = await loadVoiceList('http://a/voices');
  expect(mockFetch).toHaveBeenCalledTimes(1);
  expect(first).toEqual(list);
  expect(getVoiceListCache('http://a/voices')).toEqual(list);

  // 第二次命中缓存：不再发起请求
  const second = await loadVoiceList('http://a/voices');
  expect(mockFetch).toHaveBeenCalledTimes(1);
  expect(second).toEqual(list);
});

test('手动刷新强制请求并更新缓存', async () => {
  mockFetch.mockResolvedValueOnce(okResponse([{ id: 'v1', name: '音色1' }]));
  await loadVoiceList('http://b/voices');

  mockFetch.mockResolvedValueOnce(okResponse([{ id: 'v2', name: '音色2' }]));
  const latest = await refreshVoiceList('http://b/voices');
  expect(mockFetch).toHaveBeenCalledTimes(2);
  expect(latest).toEqual([{ id: 'v2', name: '音色2' }]);
  expect(getVoiceListCache('http://b/voices')).toEqual([
    { id: 'v2', name: '音色2' },
  ]);
});

test('刷新失败保留旧缓存，错误抛给调用方', async () => {
  mockFetch.mockResolvedValueOnce(okResponse([{ id: 'v1', name: '音色1' }]));
  await loadVoiceList('http://c/voices');

  mockFetch.mockRejectedValueOnce(new Error('network'));
  await expect(refreshVoiceList('http://c/voices')).rejects.toThrow('network');
  expect(getVoiceListCache('http://c/voices')).toEqual([
    { id: 'v1', name: '音色1' },
  ]);
});

test('空列表不写入缓存，下次进入仍会自动请求', async () => {
  mockFetch.mockResolvedValueOnce(okResponse([]));
  await loadVoiceList('http://d/voices');
  expect(getVoiceListCache('http://d/voices')).toBeNull();

  mockFetch.mockResolvedValueOnce(okResponse([{ id: 'v1', name: '音色1' }]));
  await loadVoiceList('http://d/voices');
  expect(mockFetch).toHaveBeenCalledTimes(2);
});

test('同一地址并发请求共用一次', async () => {
  mockFetch.mockResolvedValueOnce(okResponse([{ id: 'v1', name: '音色1' }]));
  const [first, second] = await Promise.all([
    loadVoiceList('http://e/voices'),
    loadVoiceList('http://e/voices'),
  ]);
  expect(mockFetch).toHaveBeenCalledTimes(1);
  expect(first).toEqual(second);
});
