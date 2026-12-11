/* eslint-env jest */

/**
 * Jest 原生模块桩：
 * - 文件选择器与文件系统库在测试环境没有原生实现，统一 mock。
 * - 只覆盖当前代码实际用到的导出，保持测试轻量。
 */

jest.mock('@react-native-documents/picker', () => ({
  __esModule: true,
  pick: jest.fn(),
  types: { plainText: 'text/plain' },
  errorCodes: { OPERATION_CANCELED: 'OPERATION_CANCELED' },
  isErrorWithCode: jest.fn(() => false),
}));

jest.mock('react-native-blob-util', () => ({
  __esModule: true,
  fs: {
    dirs: { DocumentDir: '/mock/documents' },
    exists: jest.fn(async () => false),
    mkdir: jest.fn(async () => undefined),
    ls: jest.fn(async () => []),
    cp: jest.fn(async () => undefined),
    unlink: jest.fn(async () => undefined),
    // 派生正文写入用：先清空再顺序追加
    writeFile: jest.fn(async () => 0),
    appendFile: jest.fn(async () => 0),
    // 解析内核测试用：读取文件区间与文件信息
    read: jest.fn(async () => new Uint8Array()),
    stat: jest.fn(async () => ({
      filename: 'mock.txt',
      path: '/mock/documents/books/mock.txt',
      size: 0,
      type: 'file',
      lastModified: 0,
      created: null,
    })),
  },
}));

// SQLite 是原生模块，测试环境用空实现代替：默认查不到缓存、写入直接成功
jest.mock('@op-engineering/op-sqlite', () => ({
  __esModule: true,
  open: jest.fn(() => ({
    execute: jest.fn(async () => ({ rows: [], rowsAffected: 0 })),
    executeBatch: jest.fn(async () => ({ rowsAffected: 0 })),
    close: jest.fn(),
  })),
}));
