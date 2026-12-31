# API 接口文档

- 基础地址：`http://localhost:8999`（端口可用 `PORT` 环境变量覆盖）
- 所有请求体均为 `Content-Type: application/json`，除非另有说明
- 音频接口响应为二进制音频（`Content-Type: audio/*`），其余为纯文本或 JSON
- 访问 `http://localhost:8999/` 返回本接口文档（HTML），供网页开发者直接浏览与复制示例

## 接口一览

| 方法 | 路径 | 说明 | 返回 |
|------|------|------|------|
| GET | `/` | 服务说明 / 接口文档 | HTML |
| GET | `/test` | 健康检查 | 文本 |
| POST | `/asr` | 语音→ASR→LLM 回复（支持流式） | 文本/SSE |
| GET | `/asrText` | 文字→LLM 回复（支持流式） | 文本/SSE |
| POST | `/tts` | 文字合成语音 | mp3 |
| GET | `/tts` | 文字合成语音（浏览器测试） | mp3 |
| POST | `/emotion-tts` | 语气（情感）合成语音 | 音频 |
| GET | `/emotion-tts` | 语气合成（浏览器测试，默认参数） | 音频 |
| GET | `/voices` | 获取全部音色列表 | JSON |
| GET | `/chatVoice` | 文字→LLM 回复→语音 | mp3 |
| POST | `/asrVoice` | 语音→ASR→LLM 回复→语音 | mp3 |
| POST | `/novelToTts` | 小说完整链路：分析+合成 | 音频 |
| POST | `/novel/analyze` | 小说情感/角色分析 | JSON |
| POST | `/novel/analyzeToTts` | 情感结果转语音（合并） | 音频 |
| POST | `/novel/proofread` | 上传整本 TXT 启动精校（单任务，忙时 409） | JSON |
| GET | `/novel/proofread/status` | 精校进度查询 | JSON |
| POST | `/novel/proofread/stop` | 中止当前精校任务 | JSON |
| GET | `/novel/proofread/files` | 我的精校文件列表（留存 7 天） | JSON |
| GET | `/novel/proofread/file/:jobId` | 下载精校结果 TXT | 文本 |

---

## 1. 文本对话

### GET /asrText
文字经大模型对话后返回回复文本（默认"你好"）。

**参数**：

| 参数 | 位置 | 必填 | 默认 | 说明 |
|------|------|------|------|------|
| `text` | query | 否 | `你好` | 要发送给大模型的文本 |
| `chatStream` | query | 否 | `false` | 置为 `true` 开启 SSE 流式输出（打字机效果） |

```bash
# 非流式（默认）
curl "http://localhost:8999/asrText?text=今天天气怎么样"
# 流式
curl "http://localhost:8999/asrText?text=今天天气怎么样&chatStream=true"
```

**非流式响应**：`今天天气很好，适合出门散步。`

**流式响应**：`Content-Type: text/event-stream`，逐条返回 `data` 消息，结束为 `done`：

```
data: {"content":"今天"}
data: {"content":"天气很好"}
data: {"done":true}
```

**前端流式示例**（`fetch` + `ReadableStream` 逐块读取，实现打字机效果）：

```javascript
// 通用 SSE 解析：onContent 逐块回调，onDone 结束时回调
async function readSse(res, onContent, onDone) {
  const reader = res.body.getReader();       // 读取响应数据流
  const decoder = new TextDecoder("utf-8");
  let buffer = "";                           // 缓存可能被截断的半行

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    // SSE 消息以空行分隔，逐条取出 "data:" 行
    const lines = buffer.split("\n");
    buffer = lines.pop();                    // 末尾半行留到下一轮
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const msg = JSON.parse(line.slice(5)); // 形如 {"content":"今天"}
      if (msg.done) { onDone?.(); return; }  // {done:true} 表示结束
      onContent?.(msg.content);              // 逐块追加，打字机效果
    }
  }
}

// /asrText 流式调用：文字 → LLM 回复
const res = await fetch("/asrText?text=今天天气怎么样&chatStream=true");
readSse(res, (chunk) => { replyEl.textContent += chunk; });
```

---

## 2. 语音识别对话

### POST /asr
请求体为原始音频二进制（`Content-Type: audio/mp3`），经 whisper 识别后由大模型回复。

**参数**：`chatStream` 走 query（请求体为音频二进制，无法放 JSON 参数）：置为 `true` 开启 SSE 流式输出。

```bash
# 非流式（默认）
curl -X POST http://localhost:8999/asr \
  -H "Content-Type: audio/mp3" \
  --data-binary @speech.mp3

# 流式
curl -X POST "http://localhost:8999/asr?chatStream=true" \
  -H "Content-Type: audio/mp3" \
  --data-binary @speech.mp3
```

**前端流式示例**（上传音频 → ASR → LLM 流式回复，SSE 解析复用上方 `/asrText` 的 `readSse`）：

```javascript
// audioBlob 为浏览器录制的 mp3 Blob
const res = await fetch("/asr?chatStream=true", {
  method: "POST",
  headers: { "Content-Type": "audio/mp3" },
  body: audioBlob,
});
readSse(res, (chunk) => { replyEl.textContent += chunk; }); // 逐块追加，打字机效果
```

**非流式响应**：`我在呢，有什么可以帮你的？`

---

## 3. 文字合成语音

### POST /tts

```json
{
  "text": "你好世界，欢迎使用语音合成。",
  "voice": "malele_3",
  "speed": 1.0,
  "seed": 42,
  "removeSilence": true
}
```

```bash
curl -X POST http://localhost:8999/tts \
  -H "Content-Type: application/json" \
  -d '{"text":"你好世界","voice":"malele_3","speed":1.0}'
```

**响应**：`audio/mp3` 二进制音频。

### GET /tts（浏览器测试）
只需 `text`，其余可选 `voice / speed / seed / removeSilence`。

```
http://localhost:8999/tts?text=你好世界&voice=malele_3&speed=1
```

---

## 4. 语气（情感）语音合成

### POST /emotion-tts
三种情感控制方式（互斥，由 `emotionMode` 选择）：

- **方式 3（默认）**：文本情感，由 QwenEmotion 自动推断

```json
{
  "text": "今天天气真好，我们一起去公园散步吧。",
  "voice": "malele_3",
  "emotionMode": 3,
  "emoText": "开心地说",
  "format": "mp3",
  "bitrate": 64
}
```

- **方式 1**：参考音频情感（`emoAudioPrompt` 为音色 id 或路径）

```json
{
  "text": "今天天气真好。",
  "emotionMode": 1,
  "emoAudioPrompt": "voice_07",
  "emoAlpha": 0.65
}
```

- **方式 2**：8 维情感向量 `[happy, angry, sad, afraid, disgusted, melancholic, surprised, calm]`

```json
{
  "text": "今天天气真好。",
  "emotionMode": 2,
  "emoVector": [0, 0, 0, 0, 0, 0, 0, 1],
  "emoAlpha": 0.65
}
```

**可选参数**：`voice`（音色）、`speed`（语速）、`seed`（固定结果）、`removeSilence`（去静音）、`format`（wav/mp3/ogg/flac，默认 mp3）、`bitrate`（仅 mp3，32~128）。

**响应**：对应格式的二进制音频。

### GET /emotion-tts（浏览器测试）
只需 `text`，其余用默认值。

```
http://localhost:8999/emotion-tts?text=今天天气真好
```

### GET /voices（获取音色列表）
列出全部音色 id 及其中文显示名（转发 F5-TTS 服务端 `voices.yaml`）。

```bash
curl http://localhost:8999/voices
```

**响应**：

```json
[{ "name": "乐乐3", "id": "malele_3" }]
```

---

## 5. 文字对话并语音合成

### GET /chatVoice
文字→LLM 回复→合成语音，返回 mp3。

```bash
curl "http://localhost:8999/chatVoice?text=你好"
```

**响应**：`audio/mp3` 二进制音频。

---

## 6. 语音对话并语音合成

### POST /asrVoice
请求体为原始音频（`Content-Type: audio/mp3`）：语音→ASR→LLM 回复→语音。

```bash
curl -X POST http://localhost:8999/asrVoice \
  -H "Content-Type: audio/mp3" \
  --data-binary @speech.mp3
```

**响应**：`audio/mp3` 二进制音频。

---

## 7. 小说语音合成

### POST /novelToTts（完整链路）
小说文本→LLM 角色识别 + 8 维情感向量识别→分段情感 TTS→FFmpeg 合并，返回最终音频。

```json
{
  "text": "他推开门，激动地说：\"你终于回来了！\"",
  "roles": ["他"],
  "voice": "malele_3",
  "format": "mp3"
}
```

**可选参数**：`roles`（角色名数组，辅助识别）、`voice`、`speed`、`format`、`bitrate`。

**响应**：对应格式的二进制音频。

### POST /novel/analyze（情感分析）
返回 JSON `segments`，供查看或二次调用 `/novel/analyzeToTts`。
每段含 8 维情感向量 `emoVector`，顺序固定为 `[happy, angry, sad, afraid, disgusted, melancholic, surprised, calm]`，各维取值 0~1。

```json
{
  "text": "他推开门，激动地说：\"你终于回来了！\"",
  "roles": ["他"]
}
```

```bash
curl -X POST http://localhost:8999/novel/analyze \
  -H "Content-Type: application/json" \
  -d '{"text":"他推开门，激动地说：你终于回来了！"}'
```

**响应**（示例向量：旁白平静 = `[0,0,0,0,0,0,0,1]`；他激动 = `[0.9,0,0,0,0,0,0.4,0.1]`）：

```json
{
  "segments": [
    { "role": "旁白", "text": "他推开门，", "emoVector": [0, 0, 0, 0, 0, 0, 0, 1] },
    { "role": "他", "text": "你终于回来了！", "emoVector": [0.9, 0, 0, 0, 0, 0, 0.4, 0.1] }
  ]
}
```

### POST /novel/analyzeToTts（情感结果转语音）
将 `/novel/analyze` 返回的 segments 逐段合成并合并为最终音频。
各段情感按 `emoVector`（8 维情感向量）合成。

```json
{
  "segments": [
    { "role": "旁白", "text": "他推开门，", "emoVector": [0, 0, 0, 0, 0, 0, 0, 1] },
    { "role": "他", "text": "你终于回来了！", "emoVector": [0.9, 0, 0, 0, 0, 0, 0.4, 0.1] }
  ],
  "voice": "malele_3",
  "format": "mp3"
}
```

**响应**：对应格式的二进制音频。

---

## 小说整本精校（AI 精校）

> 本节另有独立成篇的文档：[`AI精校接口文档.md`](AI精校接口文档.md:1)（内容与本节一致，补充字段表、状态码汇总与调用流程）。

流程 = **纯 JS 精校（规则 1~6：空白/全半角/标题/换行/段落/分章）+ AI 行内纠错（错别字、多字漏字、重复字、语法、错误标点）**。
服务端**同时只允许一本小说精校**，结果文件留存 7 天，按客户端固定 `clientId` 索引；原始文件不会被修改。
**AI 参数（地址 / KEY / 模型）由客户端在请求头传入**，服务端不配置也不保存，缺失即 `400`。

### POST /novel/proofread（上传并启动）

请求体**不是 JSON**，而是整本 TXT 的 **UTF-8 纯文本**（客户端先解码好再上传）。
**不设字数校验**：整本字数上限就是请求体上限 `20mb`（≈700 万汉字，代码常量，见 `src/config/proofread.js` 的 `bodyLimit`）。

```bash
curl -X POST "http://localhost:8999/novel/proofread?clientId=abc123&filename=novel.txt" \
  -H "Content-Type: text/plain; charset=utf-8" \
  -H "X-AI-Base-URL: http://127.0.0.1:1234/v1" \
  -H "X-AI-Key: lm-studio" \
  -H "X-AI-Model: qwen/qwen3-1.7b" \
  --data-binary "@novel.txt"
```

| 参数 | 位置 | 必填 | 说明 |
|------|------|------|------|
| `clientId` | query | 是 | 客户端固定 ID，仅允许 `[A-Za-z0-9_-]`，最长 64 |
| `filename` | query | 否 | 原文件名（仅用于展示与下载头，不参与路径） |
| `X-AI-Base-URL` | header | 是 | OpenAI 兼容端点，必须以 `http://` 或 `https://` 开头（LM Studio 本地为 `http://127.0.0.1:1234/v1`） |
| `X-AI-Key` | header | 否 | 模型 KEY；本地 LM Studio 可留空，放 URL 之外的请求头里不进日志 |
| `X-AI-Model` | header | 是 | 模型名，如 `qwen/qwen3-1.7b`、`gpt-4o-mini` |

**响应**：

| 情况 | 状态码 | 响应 |
|------|--------|------|
| 正常启动 | `202` | `{ "jobId": "20261231-081800-ab12", "totalChunks": 12 }` |
| 已有任务在跑 | `409` | `{ "error": "已有精校任务进行中", "job": { "jobId": "...", "doneChunks": 3, "totalChunks": 12, "percent": 25 } }` |
| 缺/非法 `clientId` | `400` | `{ "error": "缺少或非法的 clientId" }` |
| 缺/非法 `X-AI-Base-URL` | `400` | `{ "error": "缺少或非法的请求头 X-AI-Base-URL（需 http(s):// 开头）" }` |
| 缺/非法 `X-AI-Model` | `400` | `{ "error": "缺少或非法的请求头 X-AI-Model" }` |
| 请求体不是纯文本，或内容为空白 | `400` | `{ "error": "请求体需为 text/plain 纯文本（UTF-8）且不能为空" }` |
| 请求体超过 20MB（≈700 万汉字） | `413` | `{ "error": "请求体超过上限（20mb）" }`（由 `express.text` 的 limit 直接拒绝，不再单独校验字数） |

### GET /novel/proofread/status（进度）

全局单任务，无需传 jobId。`status` ∈ `idle` | `running` | `done` | `cancelled` | `failed`。

```json
{ "jobId": "20261231-081800-ab12", "status": "running",
  "doneChunks": 3, "totalChunks": 12, "percent": 25, "elapsedMs": 12345 }
```

- `done` 时追加 `stats`（精校统计）与 `failedChunks`（AI 失败后回退原文的块数）
- 无任务时返回 `{ "status": "idle" }`

### POST /novel/proofread/stop（中止）

无请求体。有任务 → `200 { "status": "cancelled" }`（立即停掉在途 AI 请求、删除任务目录，不再消耗 token）；无任务 → `409 { "error": "当前没有正在精校的任务" }`。

### GET /novel/proofread/files（我的精校文件）

| 参数 | 位置 | 必填 | 说明 |
|------|------|------|------|
| `clientId` | query | 是 | 客户端固定 ID |

```json
{ "files": [ { "jobId": "20261231-081800-ab12", "filename": "novel.txt",
               "size": 1342177, "createdAt": 1767164280000, "expiresAt": 1767769080000 } ] }
```

只列已完成（`done`）的结果，按创建时间倒序；`expiresAt` = 创建时间 + 7 天（留存天数是代码常量）。

### GET /novel/proofread/file/:jobId（下载结果）

| 参数 | 位置 | 必填 | 说明 |
|------|------|------|------|
| `clientId` | query | 是 | 客户端固定 ID |
| `jobId` | path | 是 | 上传响应或列表里的 jobId |

- `200`：`Content-Type: text/plain; charset=utf-8`，`Content-Disposition: attachment; filename*=UTF-8''<文件名>`
- `400`：`clientId`/`jobId` 非法；`404`：`{ "error": "文件不存在或已过期" }`

### 客户端推荐调用流程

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

**约定**：

- 上传前必须由客户端把 TXT 解码为 Unicode 文本并以 UTF-8 发送（服务端不做 GBK 等编码探测）。
- AI 参数只在**发起任务**时需要；进度查询 / 中止 / 文件列表 / 下载都不需要。服务端只在内存保留到任务结束，**不写入 `meta.json`、不进日志、不出现在任何响应里**。
- 精校后文本天然满足阅读器建章规则，可直接覆盖本地书源；原始文件不落盘、不修改。
- 结果目录结构为 `{PROOFREAD_DIR}/{clientId}/{jobId}/`，`meta.json` + `output.txt`；进程重启时未完成任务的残留目录会被清理（不做断点续跑）。
- 精校链路（config / service / controller）与小说 TTS 链路完全隔离，仅路由注册放在同一文件 `routes/novel.routes.js`。

---

## 公共参数与约定

- **chatStream**：`/asrText`、`/asr` 的流式开关，置为 `true` 时返回 SSE（`text/event-stream`），每条 `data: {"content":"..."}`，结束为 `data: {"done":true}`；流式模式不做整段文本清理，输出模型原始增量。
- **音频接口失败**：返回 `4xx`/`500` 文本错误信息（如 `缺少 text 参数`、`TTS server error`）。
- **音色 voice**：为 F5-TTS 服务端 `voices.yaml` 中的音色 id，如 `malele_3`。
- **seed**：传数字可固定合成结果（相同输入+种子=相同结果）。
- **格式 format**：`wav / mp3 / ogg / flac`，默认 `mp3`。
- **bitrate**：仅 `mp3` 有效，范围 `32~128` kbps，默认 `64`。
- **文本长度限制**：小说接口单次输入上限 6000 字（`NOVEL_MAX_TEXT_LENGTH`），最多 20 段（`NOVEL_MAX_SEGMENTS`）。
- **小说情感向量**：`/novel*` 接口的分段使用 8 维情感向量 `emoVector`，顺序固定为 `[happy, angry, sad, afraid, disgusted, melancholic, surprised, calm]`，各维取值 0~1；缺失或非法时回退默认向量（calm=1）。
- **精校（proofread）相关环境变量**：只有 2 个 —— `PROOFREAD_DIR`（结果留存目录）、`PROOFREAD_CHUNK_CHARS`（每块目标字数，默认 600，本地 1.7B 模型建议保持 600）；其余参数（留存 7 天、单块重试 2 次、单次 AI 超时 120000ms、请求体上限 20mb）都是 `src/config/proofread.js` 里的代码常量。
- **精校模型**：**不由服务端配置**，由客户端用请求头 `X-AI-Base-URL` / `X-AI-Key` / `X-AI-Model` 传入（OpenAI 兼容端点，本地 LM Studio 填 `http://127.0.0.1:1234/v1`）；精校不使用 `.env` 里的 `OPENAI_*`（那是 chat / 小说 TTS 用的）。CORS 已放行这三个头。
