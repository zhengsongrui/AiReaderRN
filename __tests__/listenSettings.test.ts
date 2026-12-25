/**
 * 听书设置单元测试
 *
 * 覆盖：语速工具、语气 TTS 工具、读库映射与默认值、幂等加载、
 *       切换引擎、更新参数、默认值初始化。
 * 数据库连接用假实现替换，不依赖原生 SQLite。
 */

import {
  clampEmotionAlpha,
  clampEmotionMode,
  clampEmotionVector,
  formatEmotionAlpha,
  formatEmotionVector,
  parseEmotionVector,
} from '../src/services/common/emotionTtsSettings';
import { SETTINGS_COLUMNS } from '../src/db/listenSettingsRepo';
import { buildListenSettingsRepairStatements } from '../src/db/migrations';
import { DEFAULT_LISTEN_SETTINGS } from '../src/services/common/listenSettings.constants';
import {
  clampTtsPrefetchCount,
  clampTtsSpeed,
  engineSpeedPatch,
  ensureListenSettingsDefaults,
  formatTtsPrefetchCount,
  formatTtsSpeed,
  getEnginePrefetchCount,
  getEngineSpeed,
  getListenSettings,
  loadListenSettings,
  setDownloadEngine,
  setListenEngine,
  supportsTtsSpeed,
  updateListenSettings,
} from '../src/services/common/listenSettings';

/** 假连接上的 execute；mock 前缀便于 jest.mock 工厂引用 */
const mockExecute = jest.fn();

jest.mock('../src/db', () => ({
  getDb: jest.fn(async () => ({ execute: mockExecute })),
}));

beforeEach(() => {
  mockExecute.mockReset();
  mockExecute.mockResolvedValue({ rows: [], rowsAffected: 0 });
});

test('语速档位规整与展示', () => {
  expect(clampTtsSpeed(3)).toBe(6);
  expect(clampTtsSpeed(99)).toBe(16);
  expect(clampTtsSpeed(Number.NaN)).toBe(10);
  expect(formatTtsSpeed(10)).toBe('1.0x');
  expect(formatTtsSpeed(12)).toBe('1.2x');
});

test('预取句数规整与展示', () => {
  expect(clampTtsPrefetchCount(-1)).toBe(0);
  expect(clampTtsPrefetchCount(99)).toBe(5);
  expect(clampTtsPrefetchCount(Number.NaN)).toBe(2);
  expect(formatTtsPrefetchCount(0)).toBe('关闭');
  expect(formatTtsPrefetchCount(3)).toBe('3 句');
});

test('语气浓度、情感模式与八维向量规整', () => {
  // 语气浓度：夹在 0~1，非法值回落默认 0.65
  expect(clampEmotionAlpha(2)).toBe(1);
  expect(clampEmotionAlpha(-1)).toBe(0);
  expect(clampEmotionAlpha(Number.NaN)).toBe(0.65);
  expect(formatEmotionAlpha(0.65)).toBe('0.65');
  // 情感模式：只认 1 / 2 / 3
  expect(clampEmotionMode(1)).toBe(1);
  expect(clampEmotionMode(2)).toBe(2);
  expect(clampEmotionMode(9)).toBe(3);
  // 八维向量：固定 8 项、各维 0~1、缺失补 0；非数组回落默认 calm = 1
  expect(clampEmotionVector([0.5, 2, -1])).toEqual([
    0.5, 1, 0, 0, 0, 0, 0, 0,
  ]);
  expect(clampEmotionVector('x')).toEqual([0, 0, 0, 0, 0, 0, 0, 1]);
  // 读库文本解析与写库序列化
  expect(parseEmotionVector('[0,0,0,0,0,0,0,1]')).toEqual([
    0, 0, 0, 0, 0, 0, 0, 1,
  ]);
  expect(parseEmotionVector('bad')).toEqual([0, 0, 0, 0, 0, 0, 0, 1]);
  expect(formatEmotionVector([1, 0])).toBe('[1,0,0,0,0,0,0,0]');
});

test('听书设置加载、切换引擎、更新参数与默认值初始化', async () => {
  // 首次读库：映射单行记录，缺失字段回落默认值
  mockExecute.mockResolvedValueOnce({
    rows: [
      {
        engine_id: 'clonetts',
        system_speed: 12,
        clone_base_url: 'http://192.168.1.10:8883',
        clone_voice: 'e60043',
        clone_speed: 8,
        clone_prefetch_count: 4,
        emotion_base_url: 'http://10.0.0.2:8999',
        emotion_voice: 'malele_4',
        emotion_speed: 12,
        emotion_prefetch_count: 1,
        emotion_alpha: 0.4,
        emotion_mode: 2,
        emotion_audio_prompt: 'malele_3',
        emotion_vector: '[0.5,0,0,0,0,0,0,0.5]',
        emotion_text: '平静地说',
        download_engine_id: 'emotiontts',
      },
    ],
  });
  await loadListenSettings();
  const stored = {
    engineId: 'clonetts',
    systemSpeed: 12,
    cloneBaseUrl: 'http://192.168.1.10:8883',
    cloneVoice: 'e60043',
    cloneSpeed: 8,
    clonePrefetchCount: 4,
    emotionBaseUrl: 'http://10.0.0.2:8999',
    emotionVoice: 'malele_4',
    emotionSpeed: 12,
    emotionPrefetchCount: 1,
    emotionAlpha: 0.4,
    emotionMode: 2,
    emotionAudioPrompt: 'malele_3',
    emotionVector: [0.5, 0, 0, 0, 0, 0, 0, 0.5],
    emotionText: '平静地说',
    downloadEngineId: 'emotiontts',
  };
  expect(getListenSettings()).toEqual(stored);

  // 已加载后再次调用不重复读库
  await loadListenSettings();
  expect(mockExecute).toHaveBeenCalledTimes(1);

  // 切换当前引擎：内存立即生效并 UPSERT 同一行
  await setListenEngine('system');
  expect(getListenSettings().engineId).toBe('system');
  const [engineSql, engineParams] = mockExecute.mock.calls[1];
  expect(engineSql).toContain('INSERT INTO listen_settings');
  expect(engineSql).toContain('ON CONFLICT(id) DO UPDATE');
  expect(engineParams).toEqual([
    1,
    'system',
    12,
    'http://192.168.1.10:8883',
    'e60043',
    8,
    4,
    'http://10.0.0.2:8999',
    'malele_4',
    12,
    1,
    0.4,
    2,
    'malele_3',
    '[0.5,0,0,0,0,0,0,0.5]',
    '平静地说',
    'emotiontts',
  ]);

  // 更新参数：合并字段后整行保存；八维向量按 JSON 文本落库
  await updateListenSettings({
    systemSpeed: 10,
    cloneSpeed: 14,
    clonePrefetchCount: 3,
    emotionAlpha: 0.8,
    emotionMode: 3,
    emotionVector: [1, 0.5, 0, 0, 0, 0, 0, 0],
  });
  expect(getListenSettings()).toEqual({
    ...stored,
    engineId: 'system',
    systemSpeed: 10,
    cloneSpeed: 14,
    clonePrefetchCount: 3,
    emotionAlpha: 0.8,
    emotionMode: 3,
    emotionVector: [1, 0.5, 0, 0, 0, 0, 0, 0],
  });
  const [, updateParams] = mockExecute.mock.calls[2];
  expect(updateParams).toEqual([
    1,
    'system',
    10,
    'http://192.168.1.10:8883',
    'e60043',
    14,
    3,
    'http://10.0.0.2:8999',
    'malele_4',
    12,
    1,
    0.8,
    3,
    'malele_3',
    '[1,0.5,0,0,0,0,0,0]',
    '平静地说',
    'emotiontts',
  ]);

  // 默认值初始化：INSERT OR IGNORE 写入默认行
  await ensureListenSettingsDefaults();
  const [ensureSql, ensureParams] = mockExecute.mock.calls[3];
  expect(ensureSql).toContain('INSERT OR IGNORE INTO listen_settings');
  expect(ensureParams).toEqual([
    1,
    DEFAULT_LISTEN_SETTINGS.engineId,
    DEFAULT_LISTEN_SETTINGS.systemSpeed,
    DEFAULT_LISTEN_SETTINGS.cloneBaseUrl,
    DEFAULT_LISTEN_SETTINGS.cloneVoice,
    DEFAULT_LISTEN_SETTINGS.cloneSpeed,
    DEFAULT_LISTEN_SETTINGS.clonePrefetchCount,
    DEFAULT_LISTEN_SETTINGS.emotionBaseUrl,
    DEFAULT_LISTEN_SETTINGS.emotionVoice,
    DEFAULT_LISTEN_SETTINGS.emotionSpeed,
    DEFAULT_LISTEN_SETTINGS.emotionPrefetchCount,
    DEFAULT_LISTEN_SETTINGS.emotionAlpha,
    DEFAULT_LISTEN_SETTINGS.emotionMode,
    DEFAULT_LISTEN_SETTINGS.emotionAudioPrompt,
    formatEmotionVector(DEFAULT_LISTEN_SETTINGS.emotionVector),
    DEFAULT_LISTEN_SETTINGS.emotionText,
    DEFAULT_LISTEN_SETTINGS.downloadEngineId,
  ]);
});

test('切换下载引擎与语速支持判断', async () => {
  // 音频播放不支持语速：设置页与暂停弹窗共用这一处判断
  expect(supportsTtsSpeed('audiofile')).toBe(false);
  expect(supportsTtsSpeed('system')).toBe(true);
  expect(supportsTtsSpeed('clonetts')).toBe(true);
  expect(supportsTtsSpeed('emotiontts')).toBe(true);

  // 音频播放引擎取默认语速档位，改语速得到空补丁
  const settings = { ...DEFAULT_LISTEN_SETTINGS, engineId: 'audiofile' as const };
  expect(getEngineSpeed(settings, 'audiofile')).toBe(10);
  expect(engineSpeedPatch('audiofile', 14)).toEqual({});
  expect(getEnginePrefetchCount(settings, 'audiofile')).toBe(0);

  // 切换下载引擎：立即生效并写库（与 updateListenSettings 同一路径）
  const current = getListenSettings().downloadEngineId;
  const target = current === 'clonetts' ? 'emotiontts' : 'clonetts';
  mockExecute.mockResolvedValueOnce({ rows: [], rowsAffected: 1 });
  await setDownloadEngine(target);
  expect(getListenSettings().downloadEngineId).toBe(target);
  const [sql, params] = mockExecute.mock.calls[mockExecute.mock.calls.length - 1];
  expect(sql).toContain('INSERT INTO listen_settings');
  expect(params[params.length - 1]).toBe(target);

  // 重复设置同一引擎不写库
  const callsBefore = mockExecute.mock.calls.length;
  await setDownloadEngine(target);
  expect(mockExecute.mock.calls.length).toBe(callsBefore);
});

test('listen_settings 结构自愈：补列清单与仓储列一一对应且只补缺失列', () => {
  // 仓储列去掉主键 id 后，应与补列清单完全一致（顺序也一致）
  const repoColumns = SETTINGS_COLUMNS.split(',')
    .map(name => name.trim())
    .filter(name => name !== 'id');
  const allRepair = buildListenSettingsRepairStatements([]);
  const repairColumns = allRepair.map(
    sql => sql.split(' ADD COLUMN ')[1].split(' ')[0],
  );
  expect(repairColumns).toEqual(repoColumns);

  // 已有全部列：不再补任何列
  expect(buildListenSettingsRepairStatements(['id', ...repoColumns])).toEqual(
    [],
  );

  // 只有部分列：只补缺的那几条
  const partial = buildListenSettingsRepairStatements(['id', 'engine_id']);
  expect(partial).toHaveLength(repoColumns.length - 1);
  expect(partial[0]).toContain('ADD COLUMN system_speed');
  expect(partial.join('\n')).not.toContain('ADD COLUMN engine_id');
});
