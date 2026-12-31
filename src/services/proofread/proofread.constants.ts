/**
 * AI 精校常量
 *
 * - 精校设置与 AI 精校页共用；接口口径见 docs/AI精校接口文档.md。
 * - 阈值与文案集中在此，便于调整、复用与单测引用。
 */

/** 精校服务默认地址：服务端默认端口 8999；真机需改成局域网 IP */
export const DEFAULT_PROOFREAD_SERVICE_URL = 'http://127.0.0.1:8999';

/** 错误提示里的服务名 */
export const PROOFREAD_SERVICE_NAME = 'AI 精校服务';

/** 进度轮询间隔：文档建议 2~3 秒 */
export const PROOFREAD_POLL_INTERVAL_MS = 2500;

/** 轮询连续失败上限：超过后停止轮询并保留最后一次进度 */
export const PROOFREAD_POLL_MAX_FAILURES = 3;

/** 请求超时（毫秒）：整本上传 + 状态查询共用一个上限 */
export const PROOFREAD_REQUEST_TIMEOUT_MS = 120000;

/** 精校结果导入书架时的文件名后缀：{原名}_AI精校版.txt */
export const PROOFREAD_SUFFIX = '_AI精校版';

/** 客户端 ID 前缀：整体满足 [A-Za-z0-9_]，长度远小于 64 */
export const CLIENT_ID_PREFIX = 'pr_';

/**
 * 测试接口连通性用的样本文本。
 *
 * 刻意带半角冒号 / 半角逗号与重复用词，让 AI 行内纠错有机会实际生效，
 * 长度约 40 字：单块即可完成，token 消耗极小。
 */
export const PROOFREAD_TEST_SAMPLE =
  '他说道:今天天气很好,我们去公园散散步吧。她点了点头,说:好的。';

/**
 * 单测 / 服务端测试固定使用同一个文件名，便于排查。
 */
export const PROOFREAD_TEST_FILENAME = 'proofread-test.txt';
