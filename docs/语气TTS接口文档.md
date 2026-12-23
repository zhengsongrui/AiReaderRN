# 语气 TTS（情感合成）接口文档

> 用途：供本项目接入「语气 / 情感」语音合成能力。
> 来源：`http://live2d.zhengsongrui.life/` 在线接口文档（2026-12-22 抓取），参数与字段按页面原文整理，并对照本项目听书设置与 TTS 引擎现状补充接入说明。
> 关联文档：总览见 [`indextts语音服务接口.md`](indextts语音服务接口.md:1)，小说链路见 [`小说TTS接口文档.md`](小说TTS接口文档.md:1)。

---

## 一、概述

| 项目 | 内容 |
|---|---|
| 主接口 | `POST /emotion-tts` |
| 测试接口 | `GET /emotion-tts`（仅 `text` 必传，其余用默认值） |
| 线上基础地址 | `http://live2d.zhengsongrui.life`（nginx 反向代理，路径**无** `/api` 前缀） |
| 本地 / 文档地址 | `http://localhost:8999` |
| 健康检查 | `GET /test` → 纯文本 `成功` |
| 音色列表 | `GET /voices` → `[{ "name": "乐乐3", "id": "malele_3" }, ...]` |
| 请求体 | JSON（`Content-Type: application/json`，UTF-8） |
| 成功响应 | 二进制音频，格式由 `format` 决定（默认 `mp3`） |
| 失败响应 | `4xx` / `500` 纯文本，如 `缺少 text 参数`、`TTS server error` |
| 实测状态 | 已实测：`POST /emotion-tts`（`emotionMode=3`、`format=mp3` → `200`、`audio/mpeg`，实测于 2026-12-22）、`/test`、`/voices`、`GET /tts`；`emotionMode=1/2` 与 `GET /emotion-tts` 未单独验证，字段值取自页面文档 |

---

## 二、请求参数（POST /emotion-tts）

### 2.1 通用参数

| 参数 | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `text` | string | 是 | — | 要合成的文本 |
| `voice` | string | 否 | `malele_3` | 音色 id，取自 `GET /voices` 的 `id` |
| `speed` | number | 否 | `1.0` | 语速**倍率**（浮点，不是 10 进制档位） |
| `seed` | number | 否 | — | 随机种子；相同输入 + 相同种子 = 相同音频 |
| `removeSilence` | boolean | 否 | `true` | 是否去除静音 |
| `format` | string | 否 | `mp3` | `wav` / `mp3` / `ogg` / `flac` |
| `bitrate` | number | 否 | `64` | 仅 `mp3` 生效，`32~128` kbps |

### 2.2 情感控制参数

三种情感控制方式**互斥**，由 `emotionMode` 选择，只下发对应方式的字段：

| `emotionMode` | 方式 | 生效字段 | 说明 |
|---|---|---|---|
| `1` | 参考音频情感 | `emoAudioPrompt` | 音色 id 或参考音频路径（路径需服务端可读） |
| `2` | 八维情感向量 | `emoVector` | 长度固定 8，各维 `0~1` |
| `3`（默认） | 文本情感 | `emoText` | 情感描述文本，如 `开心地说`；不传时由服务端自动推断 |

| 参数 | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `emotionMode` | number | 否 | `3` | 情感控制方式：`1` / `2` / `3` |
| `emoAudioPrompt` | string | 否 | — | 方式 1：音色 id 或参考音频路径 |
| `emoAlpha` | number | 否 | `0.65` | 情感强度（可视为语气浓度） |
| `emoVector` | number[] | 否 | — | 方式 2：8 维情感向量 |
| `emoText` | string | 否 | — | 方式 3：情感描述文本 |

八维情感向量顺序固定（各维 `0~1`）：

| 下标 | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|---|
| 维度 | happy | angry | sad | afraid | disgusted | melancholic | surprised | calm |

```
[happy, angry, sad, afraid, disgusted, melancholic, surprised, calm]
```

---

## 三、响应

- 成功：`200`，`Content-Type` 与 `format` 对应（默认 `audio/mp3`），响应体为**整段**音频二进制，不是流式分片。
- 失败：`4xx` / `500`，响应体为纯文本错误信息。

---

## 四、调用示例

```bash
# 方式 3：文本情感（最简单）
curl -X POST http://live2d.zhengsongrui.life/emotion-tts \
  -H "Content-Type: application/json" \
  -d '{"text":"今天天气真好，我们一起去公园散步吧。","emotionMode":3,"emoText":"开心地说"}' \
  --output out.mp3

# 方式 2：八维情感向量（第 8 维 calm = 1 表示平静）
curl -X POST http://live2d.zhengsongrui.life/emotion-tts \
  -H "Content-Type: application/json" \
  -d '{"text":"今天天气真好。","emotionMode":2,"emoVector":[0,0,0,0,0,0,0,1],"emoAlpha":0.65}' \
  --output out.mp3

# 方式 1：参考音频情感
curl -X POST http://live2d.zhengsongrui.life/emotion-tts \
  -H "Content-Type: application/json" \
  -d '{"text":"今天天气真好。","emotionMode":1,"emoAudioPrompt":"malele_3","emoAlpha":0.7}' \
  --output out.mp3

# 浏览器测试用 GET（仅 text 必传）
http://live2d.zhengsongrui.life/emotion-tts?text=今天天气真好
```

---

## 五、本项目接入对照

### 5.1 本项目设置项 → 接口参数

| 本项目概念（`ListenSettings` / 朗读设置） | 接口参数 | 换算 / 说明 |
|---|---|---|
| 音色（现有 `cloneVoice`，对应 `/api/voices` 的 alias） | `voice` | 本服务传 `GET /voices` 的 `id`（如 `malele_3`）；空值则用服务端默认 `malele_3`。注意现有 8883 服务传 alias，两者不可混用 |
| 语速档位（现有 `cloneSpeed`，10 = 1.0x，范围 6~16） | `speed` | `speed = 档位 / 10`（浮点倍率，如 12 → `1.2`） |
| 八维情感向量 | `emoVector` + `emotionMode=2` | 维度顺序必须与 2.2 表一致，缺省维度补 `0`，每维限制 `0~1` |
| 语气浓度 | `emoAlpha` | 默认 `0.65`，客户端限制 `0~1` |
| 参考音频情感 | `emoAudioPrompt` + `emotionMode=1` | 只能传**音色 id** 或**服务端可读路径**；本项目私有文件区路径服务端读不到，且本服务未提供参考音频上传接口，本地文件无法直接使用 |
| 文本情感描述（如 `开心地说`） | `emoText` + `emotionMode=3` | 不传 `emoText` 时由服务端自动推断 |

### 5.2 接入要点（最小实现）

1. **整段合成**：一次请求返回一整段音频，无流式、无分片、无任务状态；客户端需等待完整响应后再播放，可复用 [`cloneTtsEngine.ts`](../src/services/reader/tts/engines/cloneTtsEngine.ts:1) 的「下载 → 落盘缓存 → `TtsPlayer.playFile`」模式。
2. **参数互斥**：只下发当前 `emotionMode` 对应的字段，切模式时清空其它模式字段（例如从方式 2 切到方式 3，不要残留 `emoVector`）。
3. **缓存键**：缓存 key 需覆盖所有影响结果的参数：`text` + `voice` + `speed` + `format` + `bitrate` + `seed` + `emotionMode` + `emoAlpha` + 当前模式字段。
4. **格式选择**：默认 `mp3` 体积小；如原生播放器只接受 wav，可传 `format=wav`。
5. **超时**：情感合成比 `GET /tts` 慢（含情感推断），客户端超时需放宽。
6. **服务端未提供**：批量合成、长文本分片、缓存 / 任务状态查询、参考音频上传、按角色分配音色。

> 无情感的普通合成（`GET /tts`）与音色列表（`GET /voices`）说明见总览文档 [`indextts语音服务接口.md`](indextts语音服务接口.md:1)。
