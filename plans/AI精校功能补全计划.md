# AI 精校功能补全计划

> 依据：[`docs/AI精校接口文档.md`](../docs/AI精校接口文档.md:1)（5 个 `novel/proofread*` 接口）与本项目现有架构（[`AI代码索引.md`](../Project_docs/AI代码索引.md:1)）。
> 目标：补齐「精校设置页 + AI 精校页 + 书架入口 + 结果下载导入书架」全链路，与现有本机精校、听书下载互不干扰。

---

## 一、需求范围

| # | 需求 | 落点 |
|---|---|---|
| 1 | 设置页新增「精校设置」tab：配置 AI 精校服务地址 + 自由配置多个 AI 模型（请求地址 / KEY / 模型名称） | 设置页 tab + `proofread_settings` / `proofread_models` 表 |
| 2 | 精校设置页提供按钮进入 AI 精校页 | `SettingsScreen` → `AiProofread` 路由 |
| 3 | 书架条目「更多」菜单的 AI 精校按钮进入 AI 精校页（自动预选该书） | `BookMoreSheet` + `ShelfScreen` |
| 4 | AI 精校页：选模型、test 测试接口、选书开始精校、停止精校、查看进度 | `AiProofreadScreen` + `proofreadApi` |
| 5 | AI 精校页：查看已精校好的书籍，下载并导入书架 | `GET /novel/proofread/files` + 下载落盘到 `books/` |

**已确认约定（用户确认）**
1. `test` 采用方案 A：用内置样本文本走一次真实 `POST /novel/proofread`，拿到 `202` 立刻 `POST /novel/proofread/stop` 中止，成功即判定「精校服务 + 该模型」可调通。
2. 从书架条目菜单点「AI精校」进入时自动预选该书（页面内仍可改选其它书）。
3. 「AI 精校服务地址」默认 `http://127.0.0.1:8999`（真机需改成局域网 IP）；`clientId` 首次启动自动生成随机串并持久化。

**明确不做（超出本次需求，避免过度设计）**
- 断点续跑、任务历史详情（服务端本身就「不做断点续跑」）。
- 精校结果覆盖原书（接口约定原始文件不被修改，只走「另存新书」）。
- 模型列表拖动排序、批量操作、多模型并发对比。
- 服务端 `/novel/proofread/*` 任何改造（客户端只调接口）。

---

## 二、接口对照（客户端调用口径）

| 接口 | 用途 | 关键约束 |
|---|---|---|
| `POST /novel/proofread?clientId=&filename=` | 上传整本 TXT 并启动 | 请求体是 **UTF-8 纯文本**（非 JSON）；AI 参数走 `X-AI-Base-URL` / `X-AI-Key` / `X-AI-Model` 三个头；`202` 返回 `jobId + totalChunks`；`409` 返回 `job` 进度快照；`400 / 413` 返回 `error` |
| `GET /novel/proofread/status` | 进度轮询 | 全局单任务，**不传 jobId**；`status` 取 `idle/running/done/cancelled/failed`；返回 `doneChunks / totalChunks / percent / elapsedMs`；`done` 追加 `stats` 与 `failedChunks` |
| `POST /novel/proofread/stop` | 中止 | 无请求体；`200 → cancelled`；`409 → 当前没有正在精校的任务` |
| `GET /novel/proofread/files?clientId=` | 结果文件列表（7 天） | 返回 `jobId / filename / size / createdAt / expiresAt`，按创建时间倒序 |
| `GET /novel/proofread/file/:jobId?clientId=` | 下载结果 | `200` 返回 `text/plain; charset=utf-8` 正文；`404 → 文件不存在或已过期` |

客户端自带约定：`clientId` 满足 `[A-Za-z0-9_-]`、≤64；上传前必须先把源文件解码为 Unicode 文本再以 UTF-8 发送（复用现有解析链路的 `detectEncoding` + `decodeFile`）。

---

## 三、架构总览

```mermaid
flowchart TD
    A[书架页 更多菜单 AI精校] --> C[AiProofreadScreen]
    B[设置页 精校设置 tab] --> C
    B --> D[proofreadConfigStore 服务地址 + 模型列表 + clientId]
    C --> D
    C --> E[proofreadApi 五个接口封装]
    E --> F[AI 精校服务 novel/proofread 系列接口]
    C --> G[proofreadImport 下载并写入 books 目录]
    G --> H[books 目录 新书条目]
    H --> I[书架页 重新扫描]
    D --> J[proofread_settings 单行表 + proofread_models 表]
```

分层约定（对齐现有工程风格）：
- **纯逻辑**：`src/services/proofread/`（不依赖 React），跨「设置页 + AI 精校页 + 书架」三处共用，与现有 `shelf/`、`settings/` 同规格独立归档。
- **公共状态**：`proofreadConfigStore` 采用「模块单例 + 订阅 + 不可变快照」（与 `listenSettings` / `wallpaperStore` 同风格），页面用 `useSyncExternalStore` 接入。
- **持久化**：`src/db/proofreadRepo.ts` 只做 SQL 读写与字段映射；默认值与规整由服务层负责。
- **页面**：只做装配与展示；页面专属 Hook 放页面 `hooks/`，组件放 `modules/<组件>/{index.tsx,styles.ts}`，类型放 `types/`。

---

## 四、数据层（迁移 v13）

`src/db/migrations.ts`：`SCHEMA_VERSION` 12 → 13，新增 `V13_STATEMENTS` 与 `if (version < 13)` 分支（不动旧迁移）。

```sql
-- 精校配置：全局单行
CREATE TABLE IF NOT EXISTS proofread_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  service_base_url TEXT NOT NULL DEFAULT 'http://127.0.0.1:8999',
  client_id TEXT NOT NULL DEFAULT '',
  selected_model_id INTEGER NOT NULL DEFAULT 0   -- 0 表示未选择
);

-- AI 模型列表：可自由增删改
CREATE TABLE IF NOT EXISTS proofread_models (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  model_name TEXT NOT NULL,        -- 模型名称，即 X-AI-Model
  base_url TEXT NOT NULL,          -- 请求地址，即 X-AI-Base-URL
  api_key TEXT NOT NULL DEFAULT '',-- KEY，即 X-AI-Key，可为空
  created_at INTEGER NOT NULL
);
```

`src/db/proofreadRepo.ts` 导出：
- `loadProofreadSettings(): Promise<ProofreadSettingsRecord | null>`
- `saveProofreadSettings(record): Promise<void>`（单行 UPSERT）
- `ensureProofreadSettings(record): Promise<void>`（`INSERT OR IGNORE`）
- `listProofreadModels(): Promise<ProofreadModel[]>`（`ORDER BY id ASC`）
- `insertProofreadModel(model): Promise<number>`（返回新 id）
- `updateProofreadModel(id, patch): Promise<void>`
- `deleteProofreadModel(id): Promise<void>`
- `setSelectedModelId(id): Promise<void>`

`src/services/common/appInit.ts` 追加一行 `loadProofreadConfig().catch(() => {})`（幂等、失败不阻塞启动），确保设置默认值与 `clientId` 在首次进入页面前已就绪（符合「设置表默认值由公共设置服务与 appInit 写入」的既有约定）。

---

## 五、服务层（`src/services/proofread/`）

| 文件 | 职责 |
|---|---|
| `proofread.constants.ts` | 默认服务地址 `http://127.0.0.1:8999`、轮询间隔 `POLL_INTERVAL_MS = 2500`、连续失败上限 3、测试样本文本 `TEST_SAMPLE_TEXT`（约 40 字，含半角冒号与缺失引号，便于验证 AI 行内纠错）、结果书后缀 `PROOFREAD_SUFFIX = '_AI精校版'`、请求超时常量 |
| `proofreadRules.ts` | 纯函数：`normalizeServiceBaseUrl`（去空白 / 去尾斜杠 / 校验 `http(s)://`）、`validateModelDraft`（模型名称必填、请求地址需 `http(s)://` 开头、KEY 可空）、`normalizeClientId` 校验、`generateClientId`（`pr_` + 时间戳与随机串，字符集限定 `[A-Za-z0-9_]`，长度远小于 64） |
| `proofreadApi.ts` | 五个接口的封装与错误归一。`startProofread(...)` 返回判别联合 `{ kind: 'started', jobId, totalChunks }` / `{ kind: 'busy', job }`，其余状态抛 `ProofreadApiError`（文案优先取服务端 `error` 字段，网络失败统一「无法连接 AI 精校服务，请检查服务地址与网络」）；`getProofreadStatus`、`stopProofread`、`listProofreadFiles`、`downloadProofreadFileTo(jobId, destPath)`（blob-util `config({ path }).fetch` 直接落盘，先写 `.part` 再 `mv`，失败清理 `.part`，对齐现有下载写入顺序约定） |
| `proofreadConfigStore.ts` | 单例 + 订阅：状态 `{ loaded, serviceBaseUrl, clientId, models, selectedModelId }`；`loadProofreadConfig` 幂等读库（`clientId` 为空则生成并落库）、`setServiceBaseUrl`、`addModel`、`updateModel`、`removeModel`、`selectModel`；写操作一律「写库成功后再更新快照」，快照未变化返回同一引用 |
| `proofreadImport.ts` | 下载结果并导入书架：`importProofreadResult(serviceBaseUrl, clientId, file)` → 目标名 `{原文件名去 .txt}{PROOFREAD_SUFFIX}.txt` → `ensureBooksDir()` + `getTargetPath()` 避让重名 → `downloadProofreadFileTo` 落盘 → `getBookKey` / `formatFileSize` 组装新书条目；失败清理产物 |
| `types/proofread.types.ts` | `ProofreadModel`、`ProofreadConfigState`、`ProofreadStatus`、`ProofreadJobSnapshot`、`ProofreadFileItem`、`ProofreadModelDraft`、`ProofreadJobState`（UI 侧状态枚举）、`ProofreadApiError` 等 |

**复用既有能力（不另写一套）**
- 源书整本解码：把 [`bookPolisher.ts`](../src/services/shelf/bookPolisher.ts:67) 里的 `readSourceText` 提取为 `src/services/shelf/readBookText.ts`（导出 `readBookText(book)`），本机精校与 AI 精校共用（编码识别 `detectEncoding` + `decodeFile` 口径一致，避免 GBK 书上传乱码）。
- 书籍目录与命名：[`booksDir.ts`](../src/services/shelf/booksDir.ts:14) 的 `getTargetPath`、[`bookKey.ts`](../src/services/common/bookKey.ts:12) 的 `getBookKey`、`formatFileSize`。
- 公共 Hook：`src/hooks/useProofreadConfig.ts`（`useSyncExternalStore` 封装，设置页与 AI 精校页共用）。

---

## 六、页面层

### 6.1 导航与路由

- [`navigation.types.ts`](../src/navigation/types/navigation.types.ts:12)：`SettingsTabKey` 增加 `'proofread'`；`RootStackParamList` 增加 `AiProofread: { book?: ShelfBook } | undefined`。
- [`App.tsx`](../App.tsx:48)：根栈注册 `<Stack.Screen name="AiProofread" component={AiProofreadScreen} />`。

### 6.2 精校设置 tab（`SettingsScreen/modules/ProofreadSettingsTab/`）

`index.tsx` + `styles.ts`，装配在 [`SettingsScreen`](../src/screens/SettingsScreen/index.tsx:27) 的 `SETTINGS_TABS`（追加 `{ key: 'proofread', label: '精校设置' }`）与内容分支。

- **服务地址行**：`TextInput`（默认值来自 store）+ 「保存」按钮；提交时走 `normalizeServiceBaseUrl`，非法给行内错误文案（「服务地址需以 http:// 或 https:// 开头」）。
- **模型列表**：每项展示 `模型名称`、`请求地址`、`KEY`（已填显示「已设置」，未填显示「未设置」，不展示明文）；行内「编辑」「删除」入口，删除走 `Alert` 二次确认。
- **添加 / 编辑模型**：内联表单（三个 `TextInput`：请求地址 / KEY / 模型名称 + 保存 / 取消），保存前 `validateModelDraft`；不使用额外 Modal，与 `ListenSettingsTab` 现有表单风格一致。
- **进入 AI 精校**：底部主按钮「进入 AI 精校」→ `navigation.navigate('AiProofread')`。
- 空态：无模型时提示「还没有配置 AI 模型，添加后才能在 AI 精校页使用」。
- 配色引用 [`BRAND_COLORS`](../src/theme/colors.ts:12)，不写死主题绿色值。

### 6.3 书架入口（`BookMoreSheet` + `ShelfScreen`）

- [`BookMoreSheet`](../src/screens/ShelfScreen/modules/BookMoreSheet/index.tsx:61)：「AI精校」项由 `showComingSoon` 改为 `onAiProofread(book)` 新 prop；`shelfBooks.types.ts` 的 `BookMoreSheetProps` 增加 `onAiProofread`；不再使用的 `showComingSoon` 一并移除。
- [`ShelfScreen`](../src/screens/ShelfScreen/index.tsx:55)：新增 `handlePressAiProofread(book)` → 先 `setMoreBook(null)`，再 `navigation.navigate('AiProofread', { book })`。
- 书架刷新：`useShelfBooks` 增加「页面重新获得焦点时重新扫描」（`useFocusEffect`）——AI 精校页导入新书后返回书架即可见，不依赖页面间回调传参。

### 6.4 AI 精校页（`src/screens/AiProofreadScreen/`）

目录：`index.tsx`、`styles.ts`、`hooks/useProofreadJob.ts`、`hooks/useProofreadFiles.ts`、`hooks/useProofreadBooks.ts`、`modules/ModelPicker/`、`modules/BookPicker/`、`modules/JobProgress/`、`modules/ResultFileList/`、`types/proofread.types.ts`。

页面自上而下四块（`ScrollView`，顶部返回 + 标题「AI精校」）：

1. **模型选择区**（`ModelPicker`）：单选列出已配置模型（名称 + 请求地址），选中项走 `selectModel` 持久化；未配置模型时显示「去精校设置」提示 + 按钮跳设置页 `proofread` tab。右上角「测试」按钮：
   - 走方案 A：`POST /novel/proofread`（body = `TEST_SAMPLE_TEXT`，headers = 选中模型的三个 X-AI 头）→ `202` 后立即 `POST /novel/proofread/stop`。
   - 结果以一行状态文案展示：「✓ 精校接口可调通」或「✗ 精校服务返回 400：缺少或非法的请求头 X-AI-Model」。
   - `409`（服务端已有任务在跑）：不解他人任务，直接提示「服务端已有精校任务进行中，请等待完成后再测试」，并把 `body.job` 进度展示出来。
   - 精校任务进行中或测试进行中时按钮禁用（防重复）。
2. **书籍选择区**（`BookPicker`）：`listShelfBooks()` 扫描书架，单选展示书名 + 大小；路由带 `book` 时预选；无书架数据时提示「书架暂无书籍，请先在书架页导入 TXT」。
3. **任务区**（`JobProgress`）：「开始精校」/「停止」按钮 + 进度。
   - 开始：前置校验（已选模型 + 已选书 + 服务地址合法）→ `readBookText(book)` 整本解码 → `startProofread` → `started` 则记录 `jobId / totalChunks` 并启动轮询；`busy` 则直接展示返回的 `job` 进度并提示「服务端已有精校任务进行中」。
   - 轮询：`setTimeout` 链（非 `setInterval`，避免重叠），间隔 `POLL_INTERVAL_MS`；显示 `status` 中文、百分比进度条、`doneChunks / totalChunks`、耗时（秒）；`done` 时展示 `stats` 与 `failedChunks` 提示并触发文件列表刷新；页面失焦 / 卸载停止轮询；网络失败保留上次进度并提示，连续失败 3 次停止轮询。
   - 停止：`POST /novel/proofread/stop` → 成功清空进度、停轮询、提示「已中止精校」；`409` 提示「当前没有正在精校的任务」并刷新一次状态。
4. **结果文件区**（`ResultFileList`）：`GET /novel/proofread/files?clientId=`（进入页面 / 任务完成 / 手动刷新时拉取），每项展示 `filename`、`size`（格式化）、剩余有效天数（由 `expiresAt` 换算）、「下载并导入书架」按钮；导入成功提示「已导入《{书名}》到书架」并刷新列表；失败（如 404 已过期）提示服务端文案并可刷新；下载中禁用按钮防重复点击。

**状态归属**：任务与进度状态全部在 `useProofreadJob`（页面内存），不放 `services`，与「AI 精校是页面级一次性任务」的定位一致；`proofreadConfigStore` 才是跨页面共享状态。

---

## 七、关键流程时序

```mermaid
sequenceDiagram
    participant U as 用户
    participant S as AiProofreadScreen
    participant API as proofreadApi
    participant SV as AI 精校服务
    U->>S: 选模型 + 选书 + 开始精校
    S->>S: readBookText 整本解码为 UTF-8 文本
    S->>API: startProofread
    API->>SV: POST /novel/proofread 纯文本 + 三个 X-AI 头
    SV-->>API: 202 jobId totalChunks
    loop 每 2.5s 直到非 running
        S->>API: getProofreadStatus
        API->>SV: GET /novel/proofread/status
        SV-->>S: percent doneChunks totalChunks elapsedMs
    end
    S->>API: listProofreadFiles
    API->>SV: GET /novel/proofread/files
    U->>S: 下载并导入书架
    S->>API: downloadProofreadFileTo 落盘 .part 再改名
    API->>SV: GET /novel/proofread/file/:jobId
    S->>S: books 目录新增新书 返回书架自动刷新
```

---

## 八、文件清单

**新增**
- `src/db/proofreadRepo.ts`
- `src/services/proofread/proofread.constants.ts`
- `src/services/proofread/proofreadRules.ts`
- `src/services/proofread/proofreadApi.ts`
- `src/services/proofread/proofreadConfigStore.ts`
- `src/services/proofread/proofreadImport.ts`
- `src/services/proofread/types/proofread.types.ts`
- `src/services/shelf/readBookText.ts`（从 `bookPolisher.ts` 抽出的共用解码读取）
- `src/hooks/useProofreadConfig.ts`
- `src/screens/SettingsScreen/modules/ProofreadSettingsTab/{index.tsx,styles.ts}`
- `src/screens/AiProofreadScreen/{index.tsx,styles.ts}`
- `src/screens/AiProofreadScreen/hooks/{useProofreadJob.ts,useProofreadFiles.ts,useProofreadBooks.ts}`
- `src/screens/AiProofreadScreen/modules/{ModelPicker,BookPicker,JobProgress,ResultFileList}/{index.tsx,styles.ts}`
- `src/screens/AiProofreadScreen/types/proofread.types.ts`
- `__tests__/{proofreadApi.test.ts,proofreadRules.test.ts,proofreadConfigStore.test.ts,proofreadImport.test.ts}`

**修改**
- `src/db/migrations.ts`（v13 两张表 + `SCHEMA_VERSION = 13`）
- `src/services/common/appInit.ts`（预热精校配置）
- `src/navigation/types/navigation.types.ts`（`SettingsTabKey` + `AiProofread` 路由）
- `App.tsx`（注册页面）
- `src/screens/SettingsScreen/index.tsx`（tab 清单与内容分支）
- `src/screens/ShelfScreen/modules/BookMoreSheet/index.tsx`（AI精校入口改为回调）
- `src/screens/ShelfScreen/types/shelfBooks.types.ts`（`BookMoreSheetProps.onAiProofread`）
- `src/screens/ShelfScreen/index.tsx`（跳转处理）
- `src/screens/ShelfScreen/hooks/useShelfBooks.ts`（聚焦时重新扫描）
- `src/services/shelf/bookPolisher.ts`（改用共用 `readBookText`）
- `Project_docs/AI代码索引.md`（新增功能节、目录结构、§4 迁移 v13、§6 修改落点、§7 测试索引、§8 移除「AI 精校未实现」）
- `README.md`（若含功能清单则同步）

---

## 九、测试与验收

**单元测试（Jest）**
- `proofreadApi.test.ts`：mock `global.fetch` 与 blob-util，断言 5 个接口的 URL / 方法 / 查询参数 / 请求头（含 AI 三头与 `Content-Type: text/plain; charset=utf-8`）、`202 / 409 / 400 / 404 / 413` 的归一结果与错误文案、下载的 `.part → mv` 顺序与失败清理。
- `proofreadRules.test.ts`：服务地址规整（尾斜杠、空格、非法协议）、模型草稿校验（缺名称 / 缺地址 / 空 KEY 合法）、`generateClientId` 字符集与长度。
- `proofreadConfigStore.test.ts`：mock 仓储，验证加载幂等与 `clientId` 自动生成、增删改选后快照更新、写库失败时快照不变（对齐 `wallpaperStore.test.ts` 风格）。
- `proofreadImport.test.ts`：文件名 `_AI精校版` 生成与重名避让、失败清理半成品。

**命令**
```bash
npx tsc --noEmit
npx eslint src
npx jest --runInBand --silent
```

**手动验收路径**
1. 设置页「精校设置」：填服务地址 → 保存；添加 2 个模型（一个合法、一个缺模型名验证报错）→ 编辑 → 删除（二次确认）；点「进入 AI 精校」跳转成功。
2. 书架条目菜单点「AI精校」→ 进入 AI 精校页且该书已预选。
3. 选模型点「测试」：服务地址错误时应提示无法连接；模型名错误时提示服务端 400 文案；正常时提示可调通且服务端任务目录被清理（`/stop` 生效）。
4. 选一本书点「开始精校」：进度条与 `doneChunks / totalChunks` / 耗时实时更新；点「停止」后提示已中止、进度清空；再次「开始精校」若服务端仍有任务应提示并进行中进度同步。
5. 完成后结果文件区出现条目 → 「下载并导入书架」→ 提示导入成功 → 返回书架能看到 `{原名}_AI精校版` 新书且可正常打开阅读（分章正确）。
6. 退出重进 App：服务地址、模型列表、上次选中模型、`clientId` 均保留。

---

## 十、风险与注意事项

- **内存**：整本 TXT 解码 + 上传是大字符串操作，与现有本机精校同量级；上传后立刻释放解码文本引用（`raw = ''`），避免同时持有两份全文。
- **`clientId` 不可变**：一旦生成并落库就不应再改动，否则服务端 `files` 列表查不到历史结果。编辑服务地址时不影响 `clientId`。
- **全局单任务**：服务端同时只允许一本，UI 必须在 `409` 时正确展示已有任务进度而不是报错；不得在 `test` 路径上停止他人的任务。
- **明文 KEY**：KEY 落库仅用于本机请求头，展示时只显示「已设置 / 未设置」，不进日志、不进错误提示文案。
- **轮询收敛**：`done / cancelled / failed / idle` 都要停轮询；页面卸载、切后台必须停，避免后台持续打接口。
