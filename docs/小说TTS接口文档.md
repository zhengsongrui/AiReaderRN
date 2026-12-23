# 小说 TTS（角色情感合成）接口文档

> 用途：供本项目接入「小说整章 / 多角色」语音合成能力。
> 来源：`http://live2d.zhengsongrui.life/` 在线接口文档（2026-12-22 抓取），参数与字段按页面原文整理，并对照本项目听书链路补充接入说明。
> 关联文档：总览见 [`indextts语音服务接口.md`](indextts语音服务接口.md:1)，语气（情感）合成见 [`语气TTS接口文档.md`](语气TTS接口文档.md:1)。

---

## 一、概述

| 项目 | 内容 |
|---|---|
| 接口 | `POST /novelToTts`（一步式）、`POST /novel/analyze`（分析）、`POST /novel/analyzeToTts`（按分析结果合成） |
| 线上基础地址 | `http://live2d.zhengsongrui.life`（nginx 反向代理，路径**无** `/api` 前缀） |
| 本地 / 文档地址 | `http://localhost:8999` |
| 健康检查 | `GET /test` → 纯文本 `成功` |
| 请求体 | JSON（`Content-Type: application/json`，UTF-8） |
| 成功响应 | 音频二进制（按 `format`，默认 `mp3`）；`/novel/analyze` 返回 JSON |
| 失败响应 | `4xx` / `500` 纯文本 |
| 关键限制 | 单次 `text` ≤ **6000 字**（`NOVEL_MAX_TEXT_LENGTH`）；`segments` ≤ **20 段**（`NOVEL_MAX_SEGMENTS`） |
| 实测状态 | 参数取自页面文档；三个小说接口**未做真实请求验证**（已实测的只有 `/test`、`/voices`、`GET /tts`） |

---

## 二、链路结构

```mermaid
flowchart TD
    A[小说文本] --> B[POST /novel/analyze]
    B --> C[segments 数组]
    C --> D[POST /novel/analyzeToTts]
    D --> E[最终音频]
    A --> F[POST /novelToTts]
    F --> E
```

| 链路 | 调用 | 特点 |
|---|---|---|
| 一步式 | `POST /novelToTts` | 分析 + 合成一次完成，等待一次；中间结果不可见、不可复用 |
| 两步式 | `POST /novel/analyze` → `POST /novel/analyzeToTts` | 中间 `segments`（含角色与 8 维情感向量）可查看、可缓存、可微调；需两次网络等待 |

---

## 三、接口详情

### 3.1 `POST /novelToTts`

小说完整链路：文本 → LLM 角色 / 情感识别 → 分段情感 TTS → FFmpeg 合并，返回最终音频。

| 参数（Body JSON） | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `text` | string | 是 | — | 小说文本（单次 ≤ 6000 字） |
| `roles` | string[] | 否 | — | 角色名数组，辅助角色识别 |
| `voice` | string | 否 | `malele_3` | 音色 id（**全局单一**，不能按角色分配） |
| `speed` | number | 否 | `1.0` | 语速浮点倍率 |
| `format` | string | 否 | `mp3` | `wav` / `mp3` / `ogg` / `flac` |
| `bitrate` | number | 否 | `64` | 仅 `mp3`，`32~128` kbps |

- 响应：对应 `format` 的二进制音频

```bash
curl -X POST http://live2d.zhengsongrui.life/novelToTts \
  -H "Content-Type: application/json" \
  -d '{"text":"他推开门，激动地说：\"你终于回来了！\"","roles":["他"]}' \
  --output novel.mp3
```

### 3.2 `POST /novel/analyze`

角色识别 + 8 维情感向量分析，返回 `segments`（每段含 `role` / `text` / `emoVector`），可直接回传 `POST /novel/analyzeToTts`。

| 参数（Body JSON） | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `text` | string | 是 | — | 小说文本（单次 ≤ 6000 字） |
| `roles` | string[] | 否 | — | 角色名数组，辅助角色识别 |

- 响应：JSON，结构示例

```json
{
  "segments": [
    { "role": "旁白", "text": "他推开门，", "emoVector": [0, 0, 0, 0, 0, 0, 0, 1] },
    { "role": "他", "text": "你终于回来了！", "emoVector": [0.9, 0, 0, 0, 0, 0, 0.4, 0.1] }
  ]
}
```

`emoVector` 为 8 维情感向量，顺序固定（各维 `0~1`）：

```
[happy, angry, sad, afraid, disgusted, melancholic, surprised, calm]
```

```bash
curl -X POST http://live2d.zhengsongrui.life/novel/analyze \
  -H "Content-Type: application/json" \
  -d '{"text":"他推开门，激动地说：你终于回来了！"}' \
  --output analyze.json
```

### 3.3 `POST /novel/analyzeToTts`

把 `/novel/analyze` 返回的 `segments` 逐段按 8 维情感向量合成，再由服务端合并为最终音频。

| 参数（Body JSON） | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `segments` | array | 是 | — | 分段数组，每项含 `role` / `text` / `emoVector`（最多 20 段） |
| `voice` | string | 否 | `malele_3` | 音色 id（全局单一） |
| `speed` | number | 否 | `1.0` | 语速浮点倍率 |
| `format` | string | 否 | `mp3` | 音频格式 |
| `bitrate` | number | 否 | `64` | 仅 `mp3`，`32~128` kbps |

- 响应：对应 `format` 的二进制音频

```bash
curl -X POST http://live2d.zhengsongrui.life/novel/analyzeToTts \
  -H "Content-Type: application/json" \
  -d '{"segments":[{"role":"旁白","text":"他推开门，","emoVector":[0,0,0,0,0,0,0,1]},{"role":"他","text":"你终于回来了！","emoVector":[0.9,0,0,0,0,0,0.4,0.1]}],"voice":"malele_3"}' \
  --output novel.mp3
```

---

## 四、本项目接入对照

### 4.1 本项目设置项 → 接口参数

| 本项目概念（`ListenSettings` / 朗读设置） | 接口参数 | 换算 / 说明 |
|---|---|---|
| 音色（现有 `cloneVoice`） | `voice` | 本服务传 `GET /voices` 的 `id`（如 `malele_3`）；空值用服务端默认 `malele_3` |
| 语速档位（现有 `cloneSpeed`，10 = 1.0x，范围 6~16） | `speed` | `speed = 档位 / 10`（浮点倍率） |
| 章节文本 | `text` | 单次 ≤ 6000 字，超限需客户端切分 |
| 本书角色名（可选） | `roles` | 仅辅助识别，不决定音色分配 |
| 音频格式 | `format` / `bitrate` | 默认 `mp3` + `64` kbps；需 wav 时传 `format=wav` |

### 4.2 接入要点（最小实现）

1. **文本切分**：单次 ≤ 6000 字且 `segments` ≤ 20 段，超长章节必须切分多次请求；每份结果各自落盘缓存，播放时按序衔接。
2. **整段音频**：服务端返回已合并的一整段音频，无流式、无进度、无任务状态；每次调用都是黑盒等待，客户端超时需明显放宽（LLM 分析 + 多段 TTS + FFmpeg 合并，比 `GET /tts` 慢很多）。
3. **角色音色限制**：`voice` 只有一个全局参数，接口**没有**按 `role` 指定音色的能力（`roles` 只用于辅助识别）。因此本项目「角色朗读」若需多音色，只能走客户端逐段调用 `POST /emotion-tts`（每段自行指定 `voice` + `emoVector`），或等本服务扩展。
4. **两步式优先**：`/novel/analyze` 的结果（`segments`）与文本一一对应，适合做中间缓存、断点续合与人工微调；一步式 `/novelToTts` 适合简单整章一把梭。
5. **缓存键**：一步式按 `text` + `roles` + `voice` + `speed` + `format` + `bitrate`；两步式另需把 `segments` 序列化后纳入 key。
6. **错误处理**：`4xx` / `500` 返回纯文本，按文本直接提示失败原因。
7. **服务端未提供**：批量接口、任务状态查询、按角色分配音色、增量追加合成。

> 与现有 CloneTTS（`http://127.0.0.1:8883` 的 `/api/tts`、`/api/voices`）的差异对照见总览文档 [`indextts语音服务接口.md`](indextts语音服务接口.md:1) 第五节。
