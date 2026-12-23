# IndexTTS 语音服务接口文档

> 来源：云服务器在线文档 `http://live2d.zhengsongrui.life/`（GET `/` 直接返回 HTML 接口说明页，站点自述为「AI 语音助手 · API 接口文档」）。
> 抓取与实测时间：2026-12-22。
> 说明：该服务并未提供 OpenAPI 描述，实测 `GET /openapi.json`、`GET /docs` 均为 `404`（`X-Powered-By: Express`），接口信息取自根路径 HTML 文档页，并已对只读接口（`/test`、`/voices`、`GET /tts`）做过真实请求验证。

---

## 一、服务概述

| 项目 | 内容 |
|---|---|
| 文档标题 | AI 语音助手 · API 接口文档 |
| 技术栈（站点自述） | 分层模块化 Express 后端 · 本地 Whisper ASR · LLM 对话 · F5-TTS 语音合成 · 小说情感合成 |
| 文档内基础地址 | `http://localhost:8999`（端口可用 `PORT` 环境变量覆盖） |
| 线上访问地址 | `http://live2d.zhengsongrui.life`（nginx 反向代理，无 `/api` 前缀） |
| 响应头（实测） | `Access-Control-Allow-Origin: *`、`Access-Control-Allow-Credentials: true`、`X-Powered-By: Express` |
| 在线健康检查 | `GET /test` 实测返回 `200`，响应体为纯文本 `成功` |

> 注意：站点文档页写作「F5-TTS」，与项目里口头称的「IndexTTS」存在命名差异，以下按页面实际内容记录。
> 接入用拆分子文档：语气 TTS 见 [`语气TTS接口文档.md`](语气TTS接口文档.md:1)，小说 TTS 见 [`小说TTS接口文档.md`](小说TTS接口文档.md:1)。

---

## 二、接口一览

| 方法 | 路径 | 说明 | 返回类型 |
|---|---|---|---|
| GET | `/` | 服务说明 / HTML 接口文档页 | `text/html` |
| GET | `/test` | 健康检查 | 纯文本 |
| GET | `/asrText` | 文字 → LLM 回复（可 SSE 流式） | 纯文本 / SSE |
| POST | `/asr` | 音频 → ASR → LLM 回复（可 SSE 流式） | 纯文本 / SSE |
| POST | `/tts` | 文字合成语音（文档标注「暂不启用」） | `audio/mp3` |
| GET | `/tts` | 文字合成语音，浏览器测试用 | `audio/mp3` |
| POST | `/emotion-tts` | 语气（情感）合成语音 | 音频（按 `format`） |
| GET | `/emotion-tts` | 语气合成，浏览器测试用 | `audio/mp3` |
| GET | `/voices` | 获取全部音色 | JSON 数组 |
| GET | `/chatVoice` | 文字 → LLM 回复 → 语音 | `audio/mp3` |
| POST | `/asrVoice` | 音频 → ASR → LLM 回复 → 语音 | `audio/mp3` |
| POST | `/novelToTts` | 小说完整链路：分析 + 合成 | 音频（按 `format`） |
| POST | `/novel/analyze` | 小说情感 / 角色分析 | JSON |
| POST | `/novel/analyzeToTts` | 情感分析结果 → 语音合并 | 音频（按 `format`） |

---

## 三、公共参数与约定

| 项目 | 说明 |
|---|---|
| 基础地址 | `http://<host>:8999`，线上为 `http://live2d.zhengsongrui.life`；所有路径均无 `/api` 前缀 |
| 错误返回 | 音频类接口失败时返回 `4xx` / `500` 的纯文本错误信息，如 `缺少 text 参数`、`TTS server error` |
| 音色 `voice` | F5-TTS 服务端 `voices.yaml` 中的音色 id（如 `malele_3`），可通过 `GET /voices` 获取 |
| 默认音色 | 未传 `voice` 时默认 `malele_3` |
| 语速 `speed` | 浮点倍率，默认 `1.0`（注意：不是 10 进制档位） |
| 随机种子 `seed` | 传数字可固定合成结果（相同输入 + 种子 = 相同结果） |
| 音频格式 `format` | `wav` / `mp3` / `ogg` / `flac`，默认 `mp3` |
| 码率 `bitrate` | 仅 `mp3` 有效，范围 `32~128` kbps，默认 `64` |
| 静音处理 `removeSilence` | 布尔值，默认 `true`（是否去除静音） |
| 文本长度限制 | 小说接口单次输入上限 6000 字（`NOVEL_MAX_TEXT_LENGTH`），`segments` 最多 20 段（`NOVEL_MAX_SEGMENTS`） |
| 上传音频限制 | ASR 相关接口提交 `Content-Type: audio/mp3` 的原始二进制，单次 ≤ 100MB |

---

## 四、接口详情

### 4.1 `GET /`

返回 HTML 接口文档页本身，网页直接访问根地址即可查看全部 API 示例。

- 响应：`text/html`
- 实测：`200 OK`，`Content-Length: 32707`

### 4.2 `GET /test`

健康检查，确认服务是否在线。

- 请求：无参数
- 响应：纯文本 `成功`（实测 `200`，`Content-Type: text/html; charset=utf-8`，长度 6 字节）

```bash
curl http://live2d.zhengsongrui.life/test
# 成功
```

### 4.3 `GET /asrText`

文字经大模型对话后返回回复文本，默认输入「你好」。支持 `chatStream=true` 时 SSE 流式输出。

| 参数 | 位置 | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|---|
| `text` | Query | string | 否 | `你好` | 发送给大模型的文本 |
| `chatStream` | Query | boolean | 否 | `false` | 置为 `true` 开启 SSE 流式输出 |

- 非流式响应：纯文本，如 `今天天气很好，适合出门散步。`
- 流式响应：`Content-Type: text/event-stream`，每条 `data: {"content":"..."}`，结束时 `data: {"done":true}`

```bash
curl "http://live2d.zhengsongrui.life/asrText?text=今天天气怎么样"
curl "http://live2d.zhengsongrui.life/asrText?text=今天天气怎么样&chatStream=true"
```

### 4.4 `POST /asr`

上传原始音频（mp3），经本地 Whisper 识别后由大模型回复文本。

| 参数 | 位置 | 说明 |
|---|---|---|
| `Content-Type` | Header | 固定 `audio/mp3` |
| body | Body | 原始 mp3 二进制数据（≤ 100MB） |
| `chatStream` | Query | 置为 `true` 开启 SSE 流式输出（请求体是音频，只能走 query） |

- 响应：同 `/asrText`（纯文本或 SSE）

```bash
curl -X POST http://live2d.zhengsongrui.life/asr \
  -H "Content-Type: audio/mp3" \
  --data-binary @speech.mp3
```

### 4.5 `POST /tts`（文档标注「暂不启用」）

将文本合成为 mp3 语音。

| 参数（Body JSON） | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `text` | string | 是 | — | 要合成的文本 |
| `voice` | string | 否 | `malele_3` | 音色 id（见 `/voices`） |
| `speed` | number | 否 | `1.0` | 语速倍率 |
| `seed` | number | 否 | — | 固定合成结果 |
| `removeSilence` | boolean | 否 | `true` | 是否去除静音 |

- 响应：`audio/mp3` 二进制音频

```bash
curl -X POST http://live2d.zhengsongrui.life/tts \
  -H "Content-Type: application/json" \
  -d '{"text":"你好世界","voice":"malele_3","speed":1.0}' \
  --output out.mp3
```

### 4.6 `GET /tts`（浏览器测试接口）

通过 URL 查询参数直接拿到 mp3 音频。

| 参数（Query） | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `text` | string | 是 | — | 要合成的文本 |
| `voice` | string | 否 | `malele_3` | 音色 id |
| `speed` | number | 否 | `1.0` | 语速倍率 |
| `seed` | number | 否 | — | 固定合成结果 |
| `removeSilence` | boolean | 否 | `true` | 是否去除静音 |

- 响应：`audio/mp3` 二进制音频
- 实测（2026-12-22）：`GET /tts?text=你好，这是一段试听。&voice=malele_3&speed=1` 返回 `200`、`Content-Type: audio/mp3`、`Content-Disposition: inline; filename="tts.mp3"`、`Content-Length: 15717`

```bash
curl -G --data-urlencode "text=你好世界" --data-urlencode "voice=malele_3" --data-urlencode "speed=1" \
  http://live2d.zhengsongrui.life/tts --output out.mp3
```

### 4.7 `POST /emotion-tts`

> 接入说明（参数映射、缓存键、注意事项）已拆分至 [`语气TTS接口文档.md`](语气TTS接口文档.md:1)。

语气（情感）合成语音，支持三种互斥的情感控制方式，由 `emotionMode` 选择：

1. `emotionMode=1` 参考音频情感：`emoAudioPrompt` 为音色 id 或参考音频路径；
2. `emotionMode=2` 8 维情感向量：`emoVector`；
3. `emotionMode=3`（默认）文本情感：由大模型自动推断，`emoText` 为情感描述。

| 参数（Body JSON） | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `text` | string | 是 | — | 要合成的文本 |
| `voice` | string | 否 | `malele_3` | 音色 id |
| `speed` | number | 否 | `1.0` | 语速倍率 |
| `seed` | number | 否 | — | 固定合成结果 |
| `removeSilence` | boolean | 否 | `true` | 是否去除静音 |
| `format` | string | 否 | `mp3` | 音频格式：`wav` / `mp3` / `ogg` / `flac` |
| `bitrate` | number | 否 | `64` | 仅 mp3 有效，32~128 kbps |
| `emotionMode` | number | 否 | `3` | 情感控制方式：`1` / `2` / `3` |
| `emoAudioPrompt` | string | 否 | — | 方式 1：音色 id 或参考音频路径 |
| `emoAlpha` | number | 否 | `0.65` | 情感强度 |
| `emoVector` | number[] | 否 | — | 方式 2：8 维情感向量 |
| `emoText` | string | 否 | — | 方式 3：情感描述文本，如「开心地说」 |

8 维情感向量顺序（各维 0~1）：

```
[happy, angry, sad, afraid, disgusted, melancholic, surprised, calm]
```

- 响应：对应 `format` 的二进制音频

```bash
# 方式 3：文本情感
curl -X POST http://live2d.zhengsongrui.life/emotion-tts \
  -H "Content-Type: application/json" \
  -d '{"text":"今天天气真好，我们一起去公园散步吧。","emotionMode":3,"emoText":"开心地说"}' \
  --output out.mp3

# 方式 2：8 维情感向量
curl -X POST http://live2d.zhengsongrui.life/emotion-tts \
  -H "Content-Type: application/json" \
  -d '{"text":"今天天气真好。","emotionMode":2,"emoVector":[0,0,0,0,0,0,0,1],"emoAlpha":0.65}' \
  --output out.mp3
```

### 4.8 `GET /emotion-tts`（浏览器测试接口）

仅必传 `text`，其余使用默认值。

```text
http://live2d.zhengsongrui.life/emotion-tts?text=今天天气真好
```

- 响应：`audio/mp3` 二进制音频

### 4.9 `GET /voices`

获取全部音色 id 及其中文显示名（转发 F5-TTS 服务端 `voices.yaml`）。

- 请求：无参数
- 响应：JSON 数组 `[{ "name": "乐乐3", "id": "malele_3" }, ...]`
- 实测（2026-12-22）返回：

```json
[{"name":"乐乐3","id":"malele_3"},{"name":"malele_4","id":"malele_4"}]
```

### 4.10 `GET /chatVoice`

文字 → LLM 回复 → 合成语音，一步返回 mp3 音频。

| 参数（Query） | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `text` | string | 否 | `你好` | 发送给大模型的文本 |

- 响应：`audio/mp3` 二进制音频

```bash
curl "http://live2d.zhengsongrui.life/chatVoice?text=你好" --output out.mp3
```

### 4.11 `POST /asrVoice`

上传原始音频（mp3）→ Whisper 识别 → LLM 回复 → 合成语音，返回 mp3 音频。

| 参数 | 位置 | 说明 |
|---|---|---|
| `Content-Type` | Header | 固定 `audio/mp3` |
| body | Body | 原始 mp3 二进制数据（≤ 100MB） |

- 响应：`audio/mp3` 二进制音频

```bash
curl -X POST http://live2d.zhengsongrui.life/asrVoice \
  -H "Content-Type: audio/mp3" \
  --data-binary @speech.mp3 \
  --output out.mp3
```

### 4.12 `POST /novelToTts`

> 接入说明（链路选择、文本切分限制、角色音色限制）已拆分至 [`小说TTS接口文档.md`](小说TTS接口文档.md:1)。

小说完整链路：小说文本 → LLM 角色/情感识别 → 分段情感 TTS → FFmpeg 合并，返回最终音频。

| 参数（Body JSON） | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `text` | string | 是 | — | 小说文本（单次 ≤ 6000 字） |
| `roles` | string[] | 否 | — | 角色名数组，辅助识别 |
| `voice` | string | 否 | `malele_3` | 音色 id |
| `speed` | number | 否 | `1.0` | 语速倍率 |
| `format` | string | 否 | `mp3` | 音频格式 |
| `bitrate` | number | 否 | `64` | 仅 mp3，32~128 kbps |

- 响应：对应 `format` 的二进制音频

```bash
curl -X POST http://live2d.zhengsongrui.life/novelToTts \
  -H "Content-Type: application/json" \
  -d '{"text":"他推开门，激动地说：\"你终于回来了！\"","roles":["他"]}' \
  --output novel.mp3
```

### 4.13 `POST /novel/analyze`

小说角色识别 + 8 维情感向量分析，返回 `segments`（每段含 `emoVector`，各维 0~1），可二次调用 `/novel/analyzeToTts`。

| 参数（Body JSON） | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `text` | string | 是 | — | 小说文本（单次 ≤ 6000 字） |
| `roles` | string[] | 否 | — | 角色名数组，辅助识别 |

- 响应：JSON，结构示例：

```json
{
  "segments": [
    { "role": "旁白", "text": "他推开门，", "emoVector": [0, 0, 0, 0, 0, 0, 0, 1] },
    { "role": "他", "text": "你终于回来了！", "emoVector": [0.9, 0, 0, 0, 0, 0, 0.4, 0.1] }
  ]
}
```

```bash
curl -X POST http://live2d.zhengsongrui.life/novel/analyze \
  -H "Content-Type: application/json" \
  -d '{"text":"他推开门，激动地说：你终于回来了！"}'
```

### 4.14 `POST /novel/analyzeToTts`

把 `/novel/analyze` 返回的 `segments` 逐段按 8 维情感向量合成，再合并为最终音频。

| 参数（Body JSON） | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `segments` | array | 是 | — | 分段数组，每项含 `role` / `text` / `emoVector`（最多 20 段） |
| `voice` | string | 否 | `malele_3` | 音色 id |
| `speed` | number | 否 | `1.0` | 语速倍率 |
| `format` | string | 否 | `mp3` | 音频格式 |
| `bitrate` | number | 否 | `64` | 仅 mp3，32~128 kbps |

- 响应：对应 `format` 的二进制音频

```bash
curl -X POST http://live2d.zhengsongrui.life/novel/analyzeToTts \
  -H "Content-Type: application/json" \
  -d '{"segments":[{"role":"旁白","text":"他推开门，","emoVector":[0,0,0,0,0,0,0,1]},{"role":"他","text":"你终于回来了！","emoVector":[0.9,0,0,0,0,0,0.4,0.1]}],"voice":"malele_3"}' \
  --output novel.mp3
```

---

## 五、与本项目现有 CloneTTS 接入的差异（仅记录，未改任何代码）

现有 CloneTTS 适配层（`src/services/reader/tts/engines/cloneTtsEngine.ts`）与设置页使用的是本机服务 `http://127.0.0.1:8883` 的 `/api/tts` 与 `/api/voices`，与本服务的差异如下：

| 对比项 | 现有 CloneTTS（8883） | 本服务（8999 / 线上域名） |
|---|---|---|
| 合成接口 | `GET /api/tts?text=&speed=&voice=` | `GET /tts?text=&voice=&speed=`（也有 `POST /tts`，文档标注暂不启用） |
| 音色列表 | `GET /api/voices` 返回 `{id, name, alias, numSteps}` | `GET /voices` 返回 `[{name, id}]` |
| 参数名 | `voice` 传音色 `alias`，不传即默认音色 | `voice` 传音色 `id`（如 `malele_3`），不传默认 `malele_3` |
| 语速 | 10 进制档位（10 = 1.0x） | 浮点倍率（1.0 = 原速），需 `档位 / 10` 换算 |
| 音频格式 | 按 wav 缓存（`.wav`） | 默认 `audio/mp3`，可 `format=wav` 指定 |
| 额外接口 | 无 | `/emotion-tts`（三种情感控制）、`/novel*`（小说角色/情感分段合成）、`/asr*`、`/chatVoice` 等 |

> 本服务当前没有提供：批量合成、长文本分片、缓存/任务状态、音色增删等接口；能力以页面列出的 14 个接口为准。
