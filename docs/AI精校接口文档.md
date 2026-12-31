# AI 精校（小说整本）接口文档

> 用途：供本项目书架的「AI精校」入口接入整本小说文本精校能力。
> 来源：整理自总览文档 [`API.md`](API.md:321) 的「小说整本精校（AI 精校）」章节，参数与字段口径与其保持一致。
> 关联文档：接口总览见 [`API.md`](API.md:1)；本项目**移动端本机精校**的纯规则说明见 [`本机精校规则说明.md`](../Project_docs/本机精校规则说明.md:1)（规则 1~6 与该说明同口径）。

---

## 一、概述

| 项目 | 内容 |
|---|---|
| 接口 | `POST /novel/proofread`（上传并启动）、`GET /novel/proofread/status`（进度）、`POST /novel/proofread/stop`（中止）、`GET /novel/proofread/files`（文件列表）、`GET /novel/proofread/file/:jobId`（下载结果） |
| 基础地址 | `http://localhost:8999`（端口可用 `PORT` 环境变量覆盖） |
| 上传请求体 | **不是 JSON**，而是整本 TXT 的 UTF-8 纯文本（`Content-Type: text/plain; charset=utf-8`） |
| 其余请求 | 无请求体（进度查询 / 中止 / 列表 / 下载均为 GET 或空 POST） |
| 成功响应 | JSON（`202` / `200`），下载接口返回纯文本 TXT |
| 并发模型 | **全局单任务**：服务端同时只允许一本小说精校 |
| 结果留存 | 按客户端固定 `clientId` 索引，结果文件留存 **7 天** |
| 源文件 | 原始文件不会被修改（服务端也不落盘原文） |
| AI 参数 | 由客户端在请求头传入（`X-AI-Base-URL` / `X-AI-Key` / `X-AI-Model`），服务端不配置也不保存，缺失即 `400` |
| 关键限制 | 请求体上限 `20mb`（≈700 万汉字）；**不设字数校验**，整本字数上限就是请求体上限 |

---

## 二、链路结构

流程 = **纯 JS 精校（规则 1~6：空白 / 全半角 / 标题 / 换行 / 段落 / 分章）+ AI 行内纠错（错别字、多字漏字、重复字、语法、错误标点）**。

```mermaid
flowchart TD
    A[客户端上传整本 TXT UTF-8] --> B[纯 JS 精校 规则 1~6]
    B --> C[切分为 totalChunks 块]
    C --> D[逐块 AI 行内纠错]
    D --> E{单块是否成功}
    E -->|成功| F[采用纠错结果]
    E -->|重试后仍失败| G[回退原文 计入 failedChunks]
    F --> H[写入 output.txt 与 meta.json]
    G --> H
    H --> I[GET /novel/proofread/file/:jobId 下载]
```

| 阶段 | 说明 |
|---|---|
| 纯 JS 精校 | 规则 1~6（空白 / 全半角 / 标题 / 换行 / 段落 / 分章），确定性且幂等，口径见 [`本机精校规则说明.md`](../Project_docs/本机精校规则说明.md:1) |
| 分块 | 每块目标字数由 `PROOFREAD_CHUNK_CHARS` 控制（默认 600） |
| AI 行内纠错 | 错别字、多字漏字、重复字、语法、错误标点；块级失败会重试，最终仍失败则**回退原文**并计入 `failedChunks`（不整本回滚） |
| 产出 | `{PROOFREAD_DIR}/{clientId}/{jobId}/` 下的 `meta.json` + `output.txt` |

---

## 三、接口详情

### 3.1 `POST /novel/proofread`（上传并启动）

请求体**不是 JSON**，而是整本 TXT 的 **UTF-8 纯文本**（客户端先解码好再上传）。
**不设字数校验**：整本字数上限就是请求体上限 `20mb`（≈700 万汉字，代码常量，见服务端 `src/config/proofread.js` 的 `bodyLimit`）。

| 参数 | 位置 | 必填 | 说明 |
|---|---|---|---|
| `clientId` | query | 是 | 客户端固定 ID，仅允许 `[A-Za-z0-9_-]`，最长 64 |
| `filename` | query | 否 | 原文件名（仅用于展示与下载头，不参与路径） |
| `X-AI-Base-URL` | header | 是 | OpenAI 兼容端点，必须以 `http://` 或 `https://` 开头（LM Studio 本地为 `http://127.0.0.1:1234/v1`） |
| `X-AI-Key` | header | 否 | 模型 KEY；本地 LM Studio 可留空，放 URL 之外的请求头里不进日志 |
| `X-AI-Model` | header | 是 | 模型名，如 `qwen/qwen3-1.7b`、`gpt-4o-mini` |

```bash
curl -X POST "http://localhost:8999/novel/proofread?clientId=abc123&filename=novel.txt" \
  -H "Content-Type: text/plain; charset=utf-8" \
  -H "X-AI-Base-URL: http://127.0.0.1:1234/v1" \
  -H "X-AI-Key: lm-studio" \
  -H "X-AI-Model: qwen/qwen3-1.7b" \
  --data-binary "@novel.txt"
```

**响应**：

| 情况 | 状态码 | 响应 |
|---|---|---|
| 正常启动 | `202` | `{ "jobId": "20261231-081800-ab12", "totalChunks": 12 }` |
| 已有任务在跑 | `409` | `{ "error": "已有精校任务进行中", "job": { "jobId": "...", "doneChunks": 3, "totalChunks": 12, "percent": 25 } }` |
| 缺/非法 `clientId` | `400` | `{ "error": "缺少或非法的 clientId" }` |
| 缺/非法 `X-AI-Base-URL` | `400` | `{ "error": "缺少或非法的请求头 X-AI-Base-URL（需 http(s):// 开头）" }` |
| 缺/非法 `X-AI-Model` | `400` | `{ "error": "缺少或非法的请求头 X-AI-Model" }` |
| 请求体不是纯文本，或内容为空白 | `400` | `{ "error": "请求体需为 text/plain 纯文本（UTF-8）且不能为空" }` |
| 请求体超过 20MB（≈700 万汉字） | `413` | `{ "error": "请求体超过上限（20mb）" }`（由 `express.text` 的 limit 直接拒绝，不再单独校验字数） |

| 响应字段 | 类型 | 说明 |
|---|---|---|
| `jobId` | string | 本次任务 ID，用于后续下载（格式形如 `20261231-081800-ab12`） |
| `totalChunks` | number | 总块数，可据此与 `doneChunks` 计算进度 |

> `409` 表示全局已有任务在跑：响应体里带回当前 `job` 的进度快照，客户端可直接用于展示，无需再调 `status`。

---

### 3.2 `GET /novel/proofread/status`（进度）

全局单任务，**无需传 jobId**。

```json
{ "jobId": "20261231-081800-ab12", "status": "running",
  "doneChunks": 3, "totalChunks": 12, "percent": 25, "elapsedMs": 12345 }
```

| 字段 | 类型 | 说明 |
|---|---|---|
| `jobId` | string | 任务 ID |
| `status` | string | 取值为 `idle`（无任务） / `running`（进行中） / `done`（完成） / `cancelled`（已中止） / `failed`（失败） |
| `doneChunks` | number | 已完成块数 |
| `totalChunks` | number | 总块数 |
| `percent` | number | 进度百分比（示例 `25` 即 25%） |
| `elapsedMs` | number | 已耗时（毫秒） |

- `done` 时追加 `stats`（精校统计）与 `failedChunks`（AI 失败后回退原文的块数）
- 无任务时返回 `{ "status": "idle" }`

---

### 3.3 `POST /novel/proofread/stop`（中止）

无请求体。

| 情况 | 状态码 | 响应 |
|---|---|---|
| 有任务 | `200` | `{ "status": "cancelled" }`（立即停掉在途 AI 请求、删除任务目录，不再消耗 token） |
| 无任务 | `409` | `{ "error": "当前没有正在精校的任务" }` |

---

### 3.4 `GET /novel/proofread/files`（我的精校文件）

| 参数 | 位置 | 必填 | 说明 |
|---|---|---|---|
| `clientId` | query | 是 | 客户端固定 ID |

```json
{ "files": [ { "jobId": "20261231-081800-ab12", "filename": "novel.txt",
               "size": 1342177, "createdAt": 1767164280000, "expiresAt": 1767769080000 } ] }
```

| 字段 | 类型 | 说明 |
|---|---|---|
| `files[].jobId` | string | 任务 ID，可用于下载 |
| `files[].filename` | string | 上传时的原始文件名 |
| `files[].size` | number | 结果文件字节数 |
| `files[].createdAt` | number | 创建时间（毫秒时间戳） |
| `files[].expiresAt` | number | 过期时间（毫秒时间戳）= 创建时间 + 7 天（留存天数是代码常量） |

只列已完成（`done`）的结果，按创建时间倒序。

---

### 3.5 `GET /novel/proofread/file/:jobId`（下载结果）

| 参数 | 位置 | 必填 | 说明 |
|---|---|---|---|
| `clientId` | query | 是 | 客户端固定 ID |
| `jobId` | path | 是 | 上传响应或列表里的 jobId |

| 情况 | 状态码 | 响应 |
|---|---|---|
| 下载成功 | `200` | `Content-Type: text/plain; charset=utf-8`，`Content-Disposition: attachment; filename*=UTF-8''<文件名>`，响应体为精校后 TXT |
| `clientId` / `jobId` 非法 | `400` | — |
| 文件不存在或已过期 | `404` | `{ "error": "文件不存在或已过期" }` |

---

## 四、客户端推荐调用流程

```javascript
// 1. 上传整本 TXT（UTF-8 文本），AI 参数放请求头
const start = await fetch(`${BASE}/novel/proofread?clientId=${cid}&filename=${encodeURIComponent(name)}`, {
  method: "POST",
  headers: {
    "Content-Type": "text/plain; charset=utf-8",
    "X-AI-Base-URL": aiBaseUrl, // 例如 http://127.0.0.1:1234/v1
    "X-AI-Key": aiKey, // 本地 LM Studio 可传空字符串
    "X-AI-Model": aiModel, // 例如 qwen/qwen3-1.7b
  },
  body: txt,
});
if (start.status === 409) { /* 已有任务在跑，取 body.job 展示进度 */ }
const { jobId, totalChunks } = await start.json();

// 2. 轮询进度（每 2~3 秒）
const s = await (await fetch(`${BASE}/novel/proofread/status`)).json();

// 3. 中途可中止
await fetch(`${BASE}/novel/proofread/stop`, { method: "POST" });

// 4. 完成后下载 / 以后从列表再取（7 天内有效）
const file = `${BASE}/novel/proofread/file/${jobId}?clientId=${cid}`;
const list = await (await fetch(`${BASE}/novel/proofread/files?clientId=${cid}`)).json();
```

| 步骤 | 调用 | 说明 |
|---|---|---|
| 1 上传启动 | `POST /novel/proofread` | AI 参数只在**发起任务**时需要；`202` 拿 `jobId`，`409` 直接读 `body.job` 展示进度 |
| 2 轮询进度 | `GET /novel/proofread/status` | 全局单任务无需 jobId，建议每 2~3 秒一次；按 `status` + `percent` 驱动进度 UI |
| 3 中止 | `POST /novel/proofread/stop` | 立即停掉在途 AI 请求并删除任务目录，避免继续消耗 token |
| 4 下载 / 历史 | `GET /novel/proofread/file/:jobId`、`GET /novel/proofread/files` | 完成后立即下载，或之后从列表取（结果留存 7 天） |

---

## 五、约定与注意事项

- 上传前必须由客户端把 TXT **解码为 Unicode 文本并以 UTF-8 发送**（服务端不做 GBK 等编码探测）。
- AI 参数只在**发起任务**时需要；进度查询 / 中止 / 文件列表 / 下载都不需要。服务端只在内存保留到任务结束，**不写入 `meta.json`、不进日志、不出现在任何响应里**。
- 精校后文本天然满足阅读器建章规则，可直接覆盖本地书源；原始文件不落盘、不修改。
- 结果目录结构为 `{PROOFREAD_DIR}/{clientId}/{jobId}/`，`meta.json` + `output.txt`；进程重启时未完成任务的残留目录会被清理（**不做断点续跑**）。
- 精校链路（config / service / controller）与小说 TTS 链路完全隔离，仅路由注册放在同一文件 `routes/novel.routes.js`。
- 精校**不使用** `.env` 里的 `OPENAI_*`（那是 chat / 小说 TTS 用的）；CORS 已放行 `X-AI-Base-URL` / `X-AI-Key` / `X-AI-Model` 三个头。

### 状态码汇总

| 状态码 | 含义 | 出现接口 |
|---|---|---|
| `200` | 成功 | `/novel/proofread/status`、`/novel/proofread/stop`、`/novel/proofread/files`、`/novel/proofread/file/:jobId` |
| `202` | 已启动（异步任务） | `/novel/proofread` |
| `400` | 参数 / 请求头缺失或非法；请求体非纯文本或为空 | `/novel/proofread`、`/novel/proofread/file/:jobId` |
| `404` | 文件不存在或已过期 | `/novel/proofread/file/:jobId` |
| `409` | 已有任务在跑 / 当前没有正在精校的任务 | `/novel/proofread`、`/novel/proofread/stop` |
| `413` | 请求体超过 20MB | `/novel/proofread` |

---

## 六、配置与环境变量

精校相关环境变量**只有 2 个**：

| 变量 | 说明 |
|---|---|
| `PROOFREAD_DIR` | 结果留存目录 |
| `PROOFREAD_CHUNK_CHARS` | 每块目标字数，默认 `600`（本地 1.7B 模型建议保持 600） |

其余参数都是服务端代码常量（`src/config/proofread.js`）：结果留存 7 天、单块重试 2 次、单次 AI 超时 `120000ms`、请求体上限 `20mb`。

精校模型**不由服务端配置**，由客户端用请求头 `X-AI-Base-URL` / `X-AI-Key` / `X-AI-Model` 传入（OpenAI 兼容端点，本地 LM Studio 填 `http://127.0.0.1:1234/v1`）。
