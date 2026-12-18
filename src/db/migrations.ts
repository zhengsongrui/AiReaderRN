/**
 * 数据库版本迁移
 *
 * - 用 PRAGMA user_version 记录结构版本，升级时只跑未执行过的脚本。
 * - 后续新增进度、书签、音频索引表时，在此追加一段 if (version < N) 即可。
 */

import type { DB } from '@op-engineering/op-sqlite';

/** 当前结构版本：新增表或字段时自增 */
const SCHEMA_VERSION = 8;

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

/** v8：CloneTTS 预取句数，0 表示关闭预取 */
const V8_STATEMENTS: string[] = [
  'ALTER TABLE listen_settings ADD COLUMN clone_prefetch_count INTEGER NOT NULL DEFAULT 2;',
];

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

  if (version < 8) {
    await db.executeBatch(V8_STATEMENTS.map(sql => [sql]));
  }

  // PRAGMA 不支持参数占位符，此处拼接的是代码内的常量数字
  await db.execute(`PRAGMA user_version = ${SCHEMA_VERSION};`);
}
