/**
 * 数据库连接入口
 *
 * - 单例连接：首次调用才打开，后续复用同一连接。
 * - 打开后统一设置 WAL 与外键约束，再执行版本迁移。
 * - 打开失败不缓存失败结果，下一次调用可重试。
 */

import { open, type DB } from '@op-engineering/op-sqlite';

import { migrate } from './migrations';

/** 数据库文件名：默认落在应用私有数据库目录 */
const DB_NAME = 'bookreader.db';

/** 已打开的连接 */
let connection: DB | null = null;

/** 正在进行的打开任务，用于并发调用时只打开一次 */
let opening: Promise<DB> | null = null;

/** 获取数据库连接；首次调用会打开数据库并执行迁移 */
export function getDb(): Promise<DB> {
  if (connection) {
    return Promise.resolve(connection);
  }
  if (opening) {
    return opening;
  }

  opening = (async () => {
    const db = open({ name: DB_NAME });
    // WAL 提升读写并发，外键开启后才能用级联删除清理章节
    await db.execute('PRAGMA journal_mode = WAL;');
    await db.execute('PRAGMA foreign_keys = ON;');
    await migrate(db);
    connection = db;
    return db;
  })().finally(() => {
    // 成功与否都清空进行中标记，失败时允许下次重试
    opening = null;
  });

  return opening;
}
