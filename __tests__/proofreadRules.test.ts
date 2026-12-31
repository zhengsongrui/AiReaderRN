/**
 * AI 精校纯规则单元测试
 *
 * 覆盖：服务地址 / 请求地址规整与校验、模型草稿校验与规整、clientId 生成与校验。
 */

import {
  generateClientId,
  isValidClientId,
  normalizeAiBaseUrl,
  normalizeModelDraft,
  normalizeServiceBaseUrl,
  validateModelDraft,
} from '../src/services/proofread/proofreadRules';

test('服务地址规整：去首尾空白与末尾斜杠，只认 http(s)', () => {
  expect(normalizeServiceBaseUrl('  http://127.0.0.1:8999/  ')).toBe(
    'http://127.0.0.1:8999',
  );
  expect(normalizeServiceBaseUrl('https://proofread.example.com//')).toBe(
    'https://proofread.example.com',
  );
  // 非法协议 / 空串 / 缺协议：一律判为非法
  expect(normalizeServiceBaseUrl('ftp://127.0.0.1:8999')).toBeNull();
  expect(normalizeServiceBaseUrl('127.0.0.1:8999')).toBeNull();
  expect(normalizeServiceBaseUrl('   ')).toBeNull();
});

test('AI 请求地址与服务地址同口径', () => {
  expect(normalizeAiBaseUrl('http://127.0.0.1:1234/v1/')).toBe(
    'http://127.0.0.1:1234/v1',
  );
  expect(normalizeAiBaseUrl('not-a-url')).toBeNull();
});

test('模型草稿规整：三个字段去空白，请求地址去末尾斜杠，KEY 可为空', () => {
  expect(
    normalizeModelDraft({
      modelName: '  qwen/qwen3-1.7b ',
      baseUrl: ' http://127.0.0.1:1234/v1/ ',
      apiKey: '  ',
    }),
  ).toEqual({
    modelName: 'qwen/qwen3-1.7b',
    baseUrl: 'http://127.0.0.1:1234/v1',
    apiKey: '',
  });
});

test('模型草稿校验：缺名称 / 缺地址 / 非法地址各有明确文案，KEY 留空合法', () => {
  expect(
    validateModelDraft({ modelName: '  ', baseUrl: 'http://a.b/v1', apiKey: '' }),
  ).toBe('请填写模型名称');
  expect(validateModelDraft({ modelName: 'm', baseUrl: ' ', apiKey: '' })).toBe(
    '请填写请求地址',
  );
  expect(
    validateModelDraft({ modelName: 'm', baseUrl: 'localhost:1234', apiKey: '' }),
  ).toBe('请求地址需以 http:// 或 https:// 开头');
  // 合法草稿：KEY 为空串也通过
  expect(
    validateModelDraft({
      modelName: 'qwen/qwen3-1.7b',
      baseUrl: 'http://127.0.0.1:1234/v1',
      apiKey: '',
    }),
  ).toBeNull();
});

test('clientId 生成：满足服务端字符集与长度限制，且同一输入生成同一结果', () => {
  const id = generateClientId(1700000000000, 0.123456);
  expect(id.startsWith('pr_')).toBe(true);
  expect(isValidClientId(id)).toBe(true);
  expect(generateClientId(1700000000000, 0.123456)).toBe(id);
  expect(id.length).toBeLessThanOrEqual(64);
});

test('clientId 校验：空串、超长、非法字符都不通过', () => {
  expect(isValidClientId('')).toBe(false);
  expect(isValidClientId('a'.repeat(65))).toBe(false);
  expect(isValidClientId('ab cd')).toBe(false);
  expect(isValidClientId('ab_cd-12')).toBe(true);
});
