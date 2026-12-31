/**
 * 数据库版本迁移
 *
 * - 用 PRAGMA user_version 记录结构版本，升级时只跑未执行过的脚本。
 * - 后续新增进度、书签、音频索引表时，在此追加一段 if (version < N) 即可。
 */

import type { DB } from '@op-engineering/op-sqlite';

/** 当前结构版本：新增表或字段时自增 */
const SCHEMA_VERSION = 13;

/** v1：书架条目与章节索引 */
const V1_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS books (
    key TEXT PRIMARY KEY NOT NULL,
    path TEXT NOT NULL,
    size INTEGER NOT NULL,
    mtime INTEGER NOT NULL,
    encoding TEXT NOT NULL,
    parsed_at INTEGER NOT NULL
  );`,
  // end 是 SQL 关键字，列名用 end_offset 避免转义
  `CREATE TABLE IF NOT EXISTS chapters (
    book_key TEXT NOT NULL,
    idx INTEGER NOT NULL,
    title TEXT NOT NULL,
    start INTEGER NOT NULL,
    content_start INTEGER NOT NULL,
    end_offset INTEGER NOT NULL,
    PRIMARY KEY (book_key, idx),
    FOREIGN KEY (book_key) REFERENCES books(key) ON DELETE CASCADE
  );`,
];

/** v2：派生正文字节区间与解析完成标记 */
const V2_STATEMENTS: string[] = [
  // 旧数据没有派生正文，默认 0 表示字节区间不可用，读取时会走降级路径
  'ALTER TABLE chapters ADD COLUMN cache_start INTEGER NOT NULL DEFAULT 0;',
  'ALTER TABLE chapters ADD COLUMN cache_end INTEGER NOT NULL DEFAULT 0;',
  // 边解析边入库时先写 0，解析完成后置 1，避免半截数据被当成缓存命中
  'ALTER TABLE books ADD COLUMN complete INTEGER NOT NULL DEFAULT 1;',
];

/** v3：单书阅读进度，按“章 + 句”锚点保存 */
const V3_STATEMENTS: string[] = [
  // 一本书只有一条进度；书键与解析缓存同源，删书时级联清理
  `CREATE TABLE IF NOT EXISTS reading_progress (
    book_key TEXT PRIMARY KEY NOT NULL,
    chapter_start INTEGER NOT NULL,
    chapter_index INTEGER NOT NULL,
    sentence_index INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (book_key) REFERENCES books(key) ON DELETE CASCADE
  );`,
];

/** v4：句级书签，同一本书的同一章同一句只保留一条 */
const V4_STATEMENTS: string[] = [
  // 章节标题与摘要为收藏时快照，书签列表不需要逐章读取正文
  `CREATE TABLE IF NOT EXISTS bookmarks (
    book_key TEXT NOT NULL,
    chapter_start INTEGER NOT NULL,
    sentence_index INTEGER NOT NULL,
    chapter_title TEXT NOT NULL,
    excerpt TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (book_key, chapter_start, sentence_index),
    FOREIGN KEY (book_key) REFERENCES books(key) ON DELETE CASCADE
  );`,
];

/** v5：阅读页外观设置，全局单行（id 恒为 1） */
const V5_STATEMENTS: string[] = [
  // CHECK (id = 1) 从结构上限制只存在一行，避免出现多份互相冲突的设置
  `CREATE TABLE IF NOT EXISTS reader_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    background_color TEXT NOT NULL,
    background_opacity REAL NOT NULL,
    font_size REAL NOT NULL,
    font_color TEXT NOT NULL,
    line_height REAL NOT NULL,
    paragraph_spacing REAL NOT NULL
  );`,
];

/** v6：阅读设置新增字体粗细列，旧数据默认常规 */
const V6_STATEMENTS: string[] = [
  `ALTER TABLE reader_settings ADD COLUMN font_weight TEXT NOT NULL DEFAULT 'normal';`,
];

/** v7：听书设置（单行：当前引擎 + 各引擎参数） */
const V7_STATEMENTS: string[] = [
  // 与 reader_settings 同风格的单行表；后续新增引擎参数时按需加列
  `CREATE TABLE IF NOT EXISTS listen_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    engine_id TEXT NOT NULL,
    system_speed INTEGER NOT NULL,
    clone_base_url TEXT NOT NULL,
    clone_voice TEXT NOT NULL,
    clone_speed INTEGER NOT NULL
  );`,
];

/**
 * v11：下载音频记录表（只存已下载完成的句子）
 *
 * - 主键为「书 + 章起点 + 句序号」，与阅读 / 听书的分句索引一致。
 * - 只存扩展名，文件名由章节起点 + 句序号 + 扩展名推导，命名规则只在 audioPaths 一处。
 * - 书删除时由 books 外键级联清理（db/index.ts 已开启 PRAGMA foreign_keys = ON）。
 */
const V11_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS audio_downloads (
    book_key TEXT NOT NULL,
    chapter_start INTEGER NOT NULL,
    sentence_index INTEGER NOT NULL,
    extension TEXT NOT NULL,
    engine_id TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (book_key, chapter_start, sentence_index),
    FOREIGN KEY (book_key) REFERENCES books(key) ON DELETE CASCADE
  );`,
];

/**
 * v12：阅读背景壁纸列表
 *
 * - 只存私有壁纸目录下的文件名，绝对路径运行时推导（iOS 沙盒路径会变）。
 * - width / height 存原图像素尺寸：阅读页按屏幕宽度等比换算展示高度，无需等图片加载。
 * - sort_order 升序即阅读页从上到下的顺序；enabled 为 1 的壁纸才展示在阅读页。
 */
const V12_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS wallpapers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    file_name TEXT NOT NULL UNIQUE,
    width INTEGER NOT NULL,
    height INTEGER NOT NULL,
    sort_order INTEGER NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );`,
];

/**
 * v13：AI 精校配置与模型列表
 *
 * - proofread_settings 为全局单行表：精校服务地址 + 客户端固定 clientId + 上次选中的模型。
 * - proofread_models 为模型列表：可自由增删改，每项即一组「请求地址 / KEY / 模型名称」，
 *   三项分别对应发起精校任务时的 X-AI-Base-URL / X-AI-Key / X-AI-Model 请求头。
 * - selected_model_id 为 0 表示尚未选择模型；模型删除后由服务层把选中项归零。
 */
const V13_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS proofread_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    service_base_url TEXT NOT NULL DEFAULT 'http://127.0.0.1:8999',
    client_id TEXT NOT NULL DEFAULT '',
    selected_model_id INTEGER NOT NULL DEFAULT 0
  );`,
  `CREATE TABLE IF NOT EXISTS proofread_models (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    model_name TEXT NOT NULL,
    base_url TEXT NOT NULL,
    api_key TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL
  );`,
];

/**
 * v8 ~ v11：listen_settings 结构补齐（按真实列自愈）
 *
 * - v8 的 CloneTTS 预取列、v9 的语气 TTS 列、v11 的下载引擎列合并到本段，避免 DDL 在两处重复维护。
 * - 旧版迁移只按 PRAGMA user_version 判断是否执行，设备上出现过「版本号已到 9 但列没补齐」的漂移，
 *   导致听书设置的读写全部报错（错误又被上层静默吞掉，表现为退出 App 后配置全丢）。
 * - 因此这里不看具体版本号，只按 PRAGMA table_info 的真实列逐条补，缺表则按完整定义建表。
 * - 列定义即 listen_settings 最终结构，与 listenSettingsRepo.SETTINGS_COLUMNS 一一对应。
 */
const LISTEN_SETTINGS_COLUMN_DDL: ReadonlyArray<{ name: string; ddl: string }> = [
  { name: 'engine_id', ddl: "engine_id TEXT NOT NULL DEFAULT 'system'" },
  { name: 'system_speed', ddl: 'system_speed INTEGER NOT NULL DEFAULT 10' },
  {
    name: 'clone_base_url',
    ddl: "clone_base_url TEXT NOT NULL DEFAULT 'http://127.0.0.1:8883'",
  },
  { name: 'clone_voice', ddl: "clone_voice TEXT NOT NULL DEFAULT ''" },
  { name: 'clone_speed', ddl: 'clone_speed INTEGER NOT NULL DEFAULT 10' },
  {
    name: 'clone_prefetch_count',
    ddl: 'clone_prefetch_count INTEGER NOT NULL DEFAULT 2',
  },
  {
    name: 'emotion_base_url',
    ddl: "emotion_base_url TEXT NOT NULL DEFAULT 'http://live2d.zhengsongrui.life'",
  },
  { name: 'emotion_voice', ddl: "emotion_voice TEXT NOT NULL DEFAULT ''" },
  { name: 'emotion_speed', ddl: 'emotion_speed INTEGER NOT NULL DEFAULT 10' },
  {
    name: 'emotion_prefetch_count',
    ddl: 'emotion_prefetch_count INTEGER NOT NULL DEFAULT 2',
  },
  { name: 'emotion_alpha', ddl: 'emotion_alpha REAL NOT NULL DEFAULT 0.65' },
  { name: 'emotion_mode', ddl: 'emotion_mode INTEGER NOT NULL DEFAULT 3' },
  {
    name: 'emotion_audio_prompt',
    ddl: "emotion_audio_prompt TEXT NOT NULL DEFAULT ''",
  },
  {
    name: 'emotion_vector',
    ddl: "emotion_vector TEXT NOT NULL DEFAULT '[0,0,0,0,0,0,0,1]'",
  },
  { name: 'emotion_text', ddl: "emotion_text TEXT NOT NULL DEFAULT ''" },
  {
    name: 'download_engine_id',
    ddl: "download_engine_id TEXT NOT NULL DEFAULT 'clonetts'",
  },
];

/** 表整体缺失时的完整建表语句：主键 + 上述全部列 */
const CREATE_LISTEN_SETTINGS_SQL = `CREATE TABLE IF NOT EXISTS listen_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  ${LISTEN_SETTINGS_COLUMN_DDL.map(column => column.ddl).join(',\n  ')}
);`;

/**
 * 计算把 listen_settings 补齐到完整结构所需的 ALTER 语句。
 * @param existing PRAGMA table_info(listen_settings) 读到的现有列名
 */
export function buildListenSettingsRepairStatements(
  existing: ReadonlyArray<string>,
): string[] {
  return LISTEN_SETTINGS_COLUMN_DDL.filter(
    column => !existing.includes(column.name),
  ).map(column => `ALTER TABLE listen_settings ADD COLUMN ${column.ddl};`);
}

/** 读取某张表当前存在的列名；表不存在时返回空数组 */
async function readTableColumns(db: DB, table: string): Promise<string[]> {
  const result = await db.execute(`PRAGMA table_info(${table});`);
  return result.rows.map(row => String(row.name));
}

/** v10 修复：表缺失就建表，列缺失就逐条补列 */
async function repairListenSettings(db: DB): Promise<void> {
  const columns = await readTableColumns(db, 'listen_settings');
  if (columns.length === 0) {
    await db.execute(CREATE_LISTEN_SETTINGS_SQL);
    return;
  }
  const statements = buildListenSettingsRepairStatements(columns);
  if (statements.length > 0) {
    await db.executeBatch(statements.map(sql => [sql]));
  }
}

/** 读取当前结构版本 */
async function readVersion(db: DB): Promise<number> {
  const result = await db.execute('PRAGMA user_version;');
  return Number(result.rows[0]?.user_version ?? 0);
}

/** 按版本依次执行迁移，最后写回新的版本号 */
export async function migrate(db: DB): Promise<void> {
  const version = await readVersion(db);
  if (version >= SCHEMA_VERSION) {
    return;
  }

  if (version < 1) {
    await db.executeBatch(V1_STATEMENTS.map(sql => [sql]));
  }

  if (version < 2) {
    await db.executeBatch(V2_STATEMENTS.map(sql => [sql]));
  }

  if (version < 3) {
    await db.executeBatch(V3_STATEMENTS.map(sql => [sql]));
  }

  if (version < 4) {
    await db.executeBatch(V4_STATEMENTS.map(sql => [sql]));
  }

  if (version < 5) {
    await db.executeBatch(V5_STATEMENTS.map(sql => [sql]));
  }

  if (version < 6) {
    await db.executeBatch(V6_STATEMENTS.map(sql => [sql]));
  }

  if (version < 7) {
    await db.executeBatch(V7_STATEMENTS.map(sql => [sql]));
  }

  // v8 ~ v11 合并为一次结构自愈：v7 建表后缺少的预取列、语气 TTS 列、下载引擎列都在这里补齐
  if (version < 11) {
    await repairListenSettings(db);
  }

  // v11：下载音频记录表；列自愈已在上一步完成
  if (version < 11) {
    await db.executeBatch(V11_STATEMENTS.map(sql => [sql]));
  }

  // v12：阅读背景壁纸列表
  if (version < 12) {
    await db.executeBatch(V12_STATEMENTS.map(sql => [sql]));
  }

  // v13：AI 精校配置（服务地址 / clientId / 选中模型）与模型列表
  if (version < 13) {
    await db.executeBatch(V13_STATEMENTS.map(sql => [sql]));
  }

  // PRAGMA 不支持参数占位符，此处拼接的是代码内的常量数字
  await db.execute(`PRAGMA user_version = ${SCHEMA_VERSION};`);
}
