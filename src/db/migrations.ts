/**
 * 数据库版本迁移
 *
 * - 用 PRAGMA user_version 记录结构版本，升级时只跑未执行过的脚本。
 * - 后续新增进度、书签、音频索引表时，在此追加一段 if (version < N) 即可。
 */

import type { DB } from '@op-engineering/op-sqlite';

/** 当前结构版本：新增表或字段时自增 */
const SCHEMA_VERSION = 2;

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

  // PRAGMA 不支持参数占位符，此处拼接的是代码内的常量数字
  await db.execute(`PRAGMA user_version = ${SCHEMA_VERSION};`);
}
