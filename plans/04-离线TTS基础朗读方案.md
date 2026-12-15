# 离线 TTS 选型与基础朗读方案（Android 单端 · 个人自用 · 开源）

> 对应规格：[`V17-听书入口与模式层.md`](../dev_docs/specs/P5/V17-听书入口与模式层.md:1)、[`V18-基础朗读逐句播放.md`](../dev_docs/specs/P5/V18-基础朗读逐句播放.md:1)
> 关联：[`00-公共规则.md`](../dev_docs/specs/00-公共规则.md:1)（S2 句定位）、[`ReaderScreen/index.tsx`](../src/screens/ReaderScreen/index.tsx:64)、[`ReaderActionBar/index.tsx`](../src/screens/ReaderScreen/modules/ReaderActionBar/index.tsx:18)、[`readingAnchor.ts`](../src/services/reader/readingAnchor.ts:12)、[`migrations.ts`](../src/db/migrations.ts:94)、[`MainApplication.kt`](../android/app/src/main/java/com/aireaderrn/MainApplication.kt:10)、[`AndroidManifest.xml`](../android/app/src/main/AndroidManifest.xml:1)

## 〇、按新约束重新评估

| 约束 | 对方案的影响 |
|---|---|
| 只做 Android | 删除 iOS 全部工作；只对接 `android.speech.tts.TextToSpeech`；原生代码量减少一半 |
| 个人自用 | 只需保证自己设备可用；无中文引擎时提示即可，不必为全机型做兜底引擎 |
| 不上架、不分享推广 | 无商店合规与隐私声明压力；但工程仍按 targetSdk 正常运行，基础朗读不需要任何危险权限 |
| 仅开源到 GitHub | 依赖许可要干净、不提交密钥与大模型文件、README 写清运行前提；代码注释保持详尽 |

**结论不变但更简单**：基础朗读仍用 **Android 系统 TTS 引擎**；最终落地为自写普通原生模块（RN 0.87 bridgeless 下 TurboModule 取不到句柄，详见文末实测结论），原生接口 **Promise 化**（读完即 resolve），不再引入事件与事件生命周期。

## 一、为什么仍选系统 TTS

- **真离线、零体积**：不打包模型，不联网；满足 V18「系统本地合成、离线零网络」。
- **个人设备可控**：自己的手机装好中文语音数据即可；音质由系统引擎决定，不满意再换引擎或升级音色。
- **维护风险最低**：社区 `react-native-tts` 已停更、走 legacy interop，在 RN 0.87 新架构下属于黑盒；自写模块仅一个 Kotlin 文件，行为完全可预期。
- **为后两种模式留插口**：统一 `TtsEngine` 接口 + `engines/` 注册表（`ttsClient` 统一入口，见 plans/06），在线音色/角色朗读只新增引擎适配层，播放编排不重写。

| 方案 | 离线 | 中文 | 体积 | 工作成本 | 结论 |
|---|---|---|---|---|---|
| 系统 TTS + 自写 TurboModule | 是 | 取决于设备引擎 | 0 | 中 | **采用** |
| `react-native-tts` 社区版 | 是 | 同上 | 0 | 低 | 不采用（停更 + 新架构风险） |
| sherpa-onnx + 中文模型 | 是 | 跨设备一致 | 约几十至上百 MB | 高 | 仅在系统音质不可接受时再评估 |
| 讯飞/云知声离线 SDK | 是 | 好 | 大且需授权 | 高 | 不采用（授权与开源性冲突） |

> 前提：设备需有中文 TTS 引擎与语音数据。自用设备先做一次系统设置检查，见第九节。

### 关于 HayaiTTS（独立 App 形态）

- 它是 App，不是库：**无法作为依赖接入本工程**，也不存在"引入 HayaiTTS 省代码"这回事。
- 若它注册了 `android.intent.action.TTS_SERVICE`（许多独立 TTS App 会这样实现），安装后在系统设置里选为默认引擎即可；我们的 `TextToSpeech` 桥接**一行不用改**，属于运行期可选引擎。
- 若它只是独立朗读 App、没有注册 TTS 服务，则与本项目无关，音色无法被复用。
- 对个人自用反而有好处：模型与体积都在它自己的 App 里，不污染本仓库；音质不满意可随时换引擎。
- 开源仓库只需在 README 写「可选安装第三方 TTS 引擎 App」，不打包、不复制其代码，并提示遵守其自身许可。
- **仍保留自写 TtsModule**：入口始终是系统 `TextToSpeech`，引擎换谁都不影响桥接。

判断方法（三步）：

1. 在它的仓库里搜索 `TextToSpeechService` 或 Manifest 中的 `android.intent.action.TTS_SERVICE`。
2. 装到手机上，看「设置 → 语言与输入 → 文字转语音」是否出现该引擎。
3. 选为默认后试听中文；能读即可直接用于基础朗读。

### 社区 RN TTS 库候选（想少写安卓代码时）

先明确：所有 RN TTS 库在 Android 上都只是包一层 `TextToSpeech`，**离线能力与音质由系统引擎决定，换库不会更好**；库只减少桥接代码。

| 库 | 维护状态 | 自己写的安卓代码 | 代价与待验证点 |
|---|---|---|---|
| `expo-speech` | Expo 官方维护 | 0，但需安装 expo-modules-core，安装脚本会改 MainApplication/MainActivity | Expo SDK 与 RN 0.87 是否对齐需确认；依赖树明显变重 |
| `react-native-tts` 原版 | 停更 | 0 | 不采用 |
| `react-native-tts` 的 GitHub fork | 多为 GitHub 仓库、未发布 npm 包 | 0 | 只能 git 安装，无版本约束，不适合开源仓库 |
| `@mhpdev/react-native-speech` | 未核实（scoped 个人/小团队命名空间） | 0（若已发布且配好 autolink） | 首要是确认它做 TTS 还是语音识别；新架构支持、发版时间、许可均未知 |
| 自写 TurboModule | 自维护 | 约 250 行 | 无外部依赖，行为与错误码可控 |

> 命名规律提示：RN 里做 TTS 的包多叫 `*-tts` / `*-speech-synthesis`；只叫 `speech` 的通常是**语音识别（SpeechRecognizer / STT）**，与「朗读」不是一类功能，先看 README 首段再谈可用性。

> 实测记录：`npm view @dr.pogodin/react-native-tts` 返回 404，该 scoped 包并不存在，此前条目作废。
>
> 待核实：`@mhpdev/react-native-speech`。在确认下面 5 条之前，不写入选型结论、不调整 todo：
>
> | 观察点 | 通过标准 | 不通过时 |
> |---|---|---|
> | 功能定位 | README 首段明确是文字转语音/朗读 | 只做语音识别 → 与本版无关，排除 |
> | 最近发布时间 | 近 12 个月内 | 超过 2 年 → 视为停更 |
> | 新架构 | 自带 codegenConfig spec，或 README 明确声明支持新架构 | 无 → RN 0.87 bridgeless 下靠 legacy interop 兜底，风险自担 |
> | 依赖重量 | 不拖入 expo 运行时等重依赖 | 重 → 省下的代码被依赖成本抵消 |
> | 许可 | MIT / Apache-2.0 | 无许可或不明 → 开源仓库不可用 |
>
> 核实命令（本机执行，逐条看输出）：
>
> ```bash
> npm view @mhpdev/react-native-speech version time.created time.modified dist-tags license repository dependencies peerDependencies
> npm view @mhpdev/react-native-speech versions --json
> npm view @mhpdev/react-native-speech codegenConfig
> npm view @mhpdev/react-native-speech readme | more
> ```
>
> 决策规则：5 条全过才当作候选 B，先写约 60 行适配层真机试跑；任一条不过，维持自写最小实现。两种情况都保留 `ttsClient.ts` + `engines/` 引擎层，保证引擎可替换。

验证清单：

- `npm view <包名> version time.modified repository peerDependencies`
- README 是否声明新架构 / TurboModule 支持
- issue 中是否有 RN 0.87 / bridgeless 的报错
- 许可是否为 MIT / Apache

建议顺序：先验证 `expo-speech` 与当前 RN 0.87 / Expo SDK 是否对齐；不通再回落到自写基线。二者底层同为系统 `TextToSpeech`，方案其余部分不变。

## 二、分层与调用链

```mermaid
flowchart TD
    A[底部操作栏 听书] --> B[listenPlayer 听书播放器]
    B --> C[ttsClient 统一入口]
    C --> D[engines 引擎适配层]
    D --> E[Android TtsModule]
    E --> F[系统 TextToSpeech 引擎]
    B --> H[chapterReader + chapterLayout 分句]
    B --> I[阅读页高亮与视窗跟随]
```

- 引擎层（`ttsClient` + `engines/`）只管把一句文本读出来；
- 编排层（`listenPlayer`，不依赖 React）只管读哪一句、下一句、暂停停止与高亮；
- UI（`useListenMode` + `ReaderScreen`）只发指令、只读状态。

## 三、原生接口（Promise 化）

最终实现为**普通原生模块**（`NativeModules.Tts`），不走 codegen；TurboModule 规格文件 `specs/NativeTts.ts` 与 `package.json` 的 `codegenConfig` 在真机实测后已删除（过程见文末实测结论）。

```ts
export type TtsNativeModule = {
  /** 初始化并检查中文可用性；失败 reject（code: init） */
  init(): Promise<void>;
  /** 朗读一句：读完 resolve；被新请求顶替或 stop 时 reject（code: cancelled） */
  speak(text: string): Promise<void>;
  /** 立即停止发声，并将未完成的 speak 以 cancelled 结算 */
  stop(): Promise<void>;
};
```

设计理由：

- V18 要求「只合成当前句，读完才取下一句」，一次一句天然就是一问一答，Promise 比事件更直观；
- 少一套事件注册/注销与 `utteranceId` 广播，个人自用场景更少出错；
- 若日后需要「发声开始」的精确时刻，再按当版需要补 `onStart`，不提前实现。

## 四、Android 实现要点

文件与注册：

- `android/app/src/main/java/com/aireaderrn/tts/TtsModule.kt`：普通 `ReactContextBaseJavaModule`，`@ReactMethod` 暴露 `init` / `speak` / `stop`。
- `android/app/src/main/java/com/aireaderrn/tts/TtsPackage.kt`：普通 `ReactPackage`，在 `createNativeModules` 返回模块实例。
- [`MainApplication.kt`](../android/app/src/main/java/com/aireaderrn/MainApplication.kt:16) 的 `packages.apply { add(TtsPackage()) }` 手动注册（app 级模块不会被 autolink）。
- [`AndroidManifest.xml`](../android/app/src/main/AndroidManifest.xml:1) 增加 `<queries><intent><action android:name="android.intent.action.TTS_SERVICE"/></intent></queries>`，保证 Android 11+ 能发现引擎。

行为约定：

1. `init`：`TextToSpeech(context, OnInitListener)`；成功后 `setLanguage(Locale.SIMPLIFIED_CHINESE)`，`LANG_MISSING_DATA` / `LANG_NOT_SUPPORTED` 视为不可用并 reject（`code: init`）；失败时释放半成品引擎，允许下次重试。
2. `speak`：若已有未完成请求，先按 `cancelled` 拒绝旧请求；`speak(text, QUEUE_FLUSH, null, utteranceId)`；只维护当前一个 `pendingPromise` + `pendingId`，回调 id 不符一律丢弃。
3. 回调：`UtteranceProgressListener` 在 binder 线程，统一 `Handler(Looper.getMainLooper())` 后处理；`onDone` resolve，`onError` reject（`code: engine`）。
4. `stop`：`tts.stop()`，并将待决请求以 `cancelled` 结算。
5. 引擎释放：不暴露 `shutdown`，统一在 `invalidate()` 中完成（停声 + `shutdown` + 清状态）。
6. 音频属性 / 音频焦点 / 长句切块 / 原生 pause：**最小版不实现**，留到确有需要再补。
7. 空句在 JS 编排层直接跳过，不调用引擎。
8. 后台行为：应用进程存活时系统 TTS 可继续朗读，熄屏一般也能读；不做前台服务（个人自用不需要），但进程被系统回收会中断，属预期。

### 最小实现边界

- 原生：`init`（含中文可用性检查）、`speak`（一次一句、读完 resolve）、`stop`；引擎释放由 `invalidate()` 兜底。
- 明确不实现、也不预埋：音频焦点、长句切块、原生 pause、发声开始回调、前台服务、真正断点续播（跨章连播已由 JS 编排层实现）。

## 五、JS 编排

文件：

- `src/services/reader/tts/`（已实现）：`ttsClient.ts` 统一入口（`speakText` / `stopTts` / `isTtsCancelled` / `setTtsEngine`）、`engines/systemTtsEngine.ts` 系统 TTS 适配、`engines/index.ts` 引擎注册表、`types/ttsEngine.types.ts` 引擎契约；错误码由原生 reject 的 `code` 直接透传（`cancelled | engine | init`），不再自建错误类型；`speakText` 带朗读代次校验（暂停/停止/新请求后不再发声）。引擎架构详见 [`06-听书引擎统一架构.md`](06-听书引擎统一架构.md:1)。
- `src/services/reader/listen/listenPlayer.ts`（已实现）：听书播放器与逐句编排（读章正文、`layoutChapter` 分句、逐句朗读、自动下一句、章末自动跳章、全书读完退出、暂停/继续/停止）。
- `src/screens/ReaderScreen/hooks/useListenMode.ts`（已实现）：React 绑定层（`useSyncExternalStore` 订阅、章对齐高亮、动作转发、卸载停止）。
- `src/screens/ReaderScreen/modules/ReaderListenSheet/`、`ReaderListenButton/`（已实现）：暂停后的听书设置底部栏与悬浮按钮组（含视窗跟随开关）。

```mermaid
stateDiagram-v2
    [*] --> 空闲
    空闲 --> 连播中: startListen
    连播中 --> 连播中: 一句读完 自动下一句
    连播中 --> 连播中: 章末 自动跳下一章
    连播中 --> 已暂停: pauseListen
    已暂停 --> 连播中: resumeListen 重读当前句
    连播中 --> 空闲: stopListen / 全书读完 / 朗读失败
    已暂停 --> 空闲: stopListen
```

编排规则：

1. 起始句 = 当前可视区第一句（阅读模式尚无点句选中）；空句跳过。
2. 一次只有一个进行中的 `speak`；完成才推进，禁止预取堆积。
3. 暂停 = `stop()` 并保留位置与高亮；继续 = 从保留位置重读当前句（Android 无原生暂停）。
4. 停止 = `stop()` + 清位置、高亮并退出听书模式。
5. 章末自动下一章第 0 句；全书最后一句读完自动退出听书模式（跨章续播已实现）。
6. 离开阅读页 / 卸载时调用 `stopListen()`；页面销毁由原生 `invalidate()` 自动释放引擎。
7. 所有 `await` 后必须检查会话号（`session`），不一致直接丢弃，防止停止后仍推进；`ttsClient` 另有朗读代次防止暂停瞬间漏停。
8. 高亮在调用朗读前置位（乐观更新）；视窗跟随仅在播放段不可见时滚到段顶。

## 六、持久化

- 当前没有听书相关表：原计划的 v6 迁移 + `listenSettingsRepo` 已回滚未落地；听书引擎 id 仅存在内存（默认 `system`）。
- 播放态与播放位置只存在内存，不落库；阅读进度仍使用现有 `reading_progress`（v3）。
- 后续需要设置持久化时，按 [`migrations.ts`](../src/db/migrations.ts:94) 现有结构追加 `if (version < 6)`，`SCHEMA_VERSION` 自增，不改旧语句。

## 七、风险与对策

| 风险 | 现象 | 对策 |
|---|---|---|
| 设备无中文引擎/语音数据 | 初始化失败或读英文腔 | `init` 返回原因，UI 提示去系统设置安装；自用设备先按第九节自检 |
| 回调线程 | 偶发崩溃或状态不更新 | 原生回调统一转主线程 |
| 停止后仍推进 | 停止后跳句 | 会话代次 + 待决表按 id 校验 |
| 引擎回调不触发 | 卡在当前句 | 超时兜底（如 15s 无完成则按错误处理并提示） |
| 超长句 | 截断、卡顿 | 最小版先观测；真出现再补切块（约 30 行），接口不变 |
| 音频焦点 | 与音乐重叠或互相打断 | 最小版接受；后续补 AudioFocus 约 20 行 |
| 熄屏/后台被杀 | 朗读中断 | 个人自用可接受，文档注明 |
| 来电/其他音频打断 | 朗读暂停或外放 | 兜底在下次切句时恢复；不追求电话级处理 |

## 八、开源仓库注意

- 不提交签名密钥与任何服务凭据；基础朗读本身不产生密钥。
- 不把语音模型或音频资源入库（当前方案零模型）。
- README 增加「运行前提」：设备需具备中文 TTS 引擎与语音数据；基础朗读无需联网。
- 新增代码全部带中文注释（项目规则第 5 条）；原生模块与 JS 封装各自说明职责边界。
- 后续若引入 sherpa-onnx 等，再核对 Apache-2.0 与具体模型许可，避免许可污染。

## 九、验收清单（自用设备）

运行前自检：系统设置 → 语言与输入 → 文字转语音 → 选择引擎 → 安装中文语音数据 → 试听。

- 飞行模式下从章首/选中句开始朗读。
- 逐句自动续播，不漏句、不重叠、不重复。
- 暂停后继续；停止后退出朗读态并清高亮。
- 朗读句高亮并滚动跟随。
- 熄屏、切后台仍能继续朗读；返回书架后彻底停止。
- 超长句（无标点长段）不截断、不卡死。
- 无中文引擎时给出可理解提示，不崩溃。

## 附：当前落地状态

听书链路已从「通路测试」演进为完整逐句朗读（交互详见 plans/07、08、09）：

- 入口：底部操作栏「听书」→ 从当前可视首句开始连播；读章/朗读失败会弹提示并退出听书模式。
- 已实现文件：`TtsModule.kt`（普通原生模块）、`TtsPackage.kt`（`ReactPackage`）、`MainApplication` 注册、Manifest `TTS_SERVICE` queries、`src/services/reader/tts/` 引擎层（见 plans/06）、`src/services/reader/listen/listenPlayer.ts` 播放器、`useListenMode` 与 `ReaderListenButton` / `ReaderListenSheet`。
- 明确未做：音频焦点、长句切块、原生 pause、听书引擎切换设置页、音频缓存、设置持久化。

### 实测结论：TurboModule 走不通，改用普通原生模块

真机（vivo X200 Ultra / Android 15 / RN 0.87.1 bridgeless）实测：

| 事实 | 结果 |
|---|---|
| `TtsPackage` 是否被注册 | 是，`add(TtsPackage())` 生效，`getReactModuleInfoProvider` 与 `getModule('Tts')` 都被调用 |
| `getModule` 返回的实例 | 非空，且 `is TurboModule == true` |
| JS 侧 `TurboModuleRegistry.get('Tts')` / `NativeModules.Tts` | 都是 `null`（同一次启动里第三方模块 `OPSQLite` 能取到） |
| `global.__turboModuleProxy` | `undefined`（bridgeless 下正常，TurboModule 走 `NativeModules` 这个 JSI 代理） |
| 改成普通 `ReactPackage` + `ReactContextBaseJavaModule` 后 | `NativeModules.Tts` 立即可用，`init` 返回 `LANG_AVAILABLE`，`speak` 返回 `SUCCESS`，`onDone` 正常回调 |

结论：**app 自带的 TurboModule 规格在本机 RN 0.87 桥接下 JS 侧拿不到句柄**，而同版本的第三方 TurboModule 正常。为不再纠缠内部实现，正式实现改为「普通原生模块 + `NativeModules.Tts`」，功能与接口契约完全一致：

- 删除 `specs/NativeTts.ts` 与 `package.json` 的 `codegenConfig`（不再依赖 codegen）；
- `TtsModule` 直接继承 `ReactContextBaseJavaModule`，四个方法加 `@ReactMethod`，`getName()` 返回 `Tts`；
- `TtsPackage` 改为 `ReactPackage`，在 `createNativeModules` 里返回模块实例；
- JS 侧 `engines/systemTtsEngine.ts` 从 `NativeModules.Tts` 取句柄，业务经 `ttsClient.ts` 只看到 `speakText` / `stopTts` / `isTtsCancelled`，不依赖原生细节。后续若换回 TurboModule，只需改这一层。

> 教训：`ReactModuleInfo` 的 6 参构造是 `(name, className, canOverrideExistingModule, needsEagerInit, isCxxModule, isTurboModule)`，`className` 必须是真实实现类全名；这两个字段写错都会让模块静默变成 `null`。

## 十、实施顺序（V17 → V18）

1. ~~`specs/NativeTts.ts` + `package.json` 的 `codegenConfig`~~：实测不可用，已删除，改普通原生模块（见上节实测结论）。
2. `TtsModule.kt` + `TtsPackage.kt` + `MainApplication` 注册 + Manifest queries。✅ 已完成
3. JS 引擎层（现为 `ttsClient.ts` + `engines/systemTtsEngine.ts`）；真机验证 init / speak / stop 三点。✅ 已完成（`shutdown` 已并入 `invalidate()`）
4. v6 迁移 + `listenSettingsRepo`：已回滚，未开始。
5. V17 / V18：听书模式、逐句朗读、自动连播与跳章、高亮与视窗跟随。✅ 已完成（plans/07、08、09）
6. 编排状态机单测：待做（当前 `__tests__` 未覆盖听书链路）。
7. README 补运行前提说明：待做。

## 十一、后续两种模式的接入位置

- 沉浸朗读（V22）：新增 `HttpTtsEngine`，内部完成取音频与播放；`listenPlayer` 编排层无感知。
- 角色朗读（V25）：同一接口返回多段音频，队列顺序播放。
- 音频缓存（S3/S4）：在引擎内部完成查缓存、请求、落盘、播放，编排层无感知。
- 因只做 Android，在线模式同样只实现 Android 播放器，无需 iOS 分支。

## 十二、社区库与自写的代码量对比（估算）

| 项目 | 社区 `react-native-tts` | 自写 TurboModule |
|---|---|---|
| 依赖数量 | +1 | 0 |
| 自己写的原生代码 | 0 | 约 250 行 Kotlin |
| 规格与 codegen 配置 | 0 | `specs` 约 20 行 + 配置约 10 行 |
| 工程注册 | 自动链接 | Package 约 35 行 + MainApplication 1 行 + Manifest 约 5 行 |
| JS 适配层 | 约 90–120 行 | 约 80–110 行 |
| **自己维护的代码合计** | **约 100 行** | **约 350–420 行** |
| 仓库外代码 | 约 1500 行在 `node_modules` | 0 |
| 新架构验证 | 需验证 legacy interop | 原生支持 |
| 出问题时的定位 | 改 `node_modules` 或打补丁 | 直接改自己的 Kotlin |

结论：**差距主要在原生层，约 250–300 行**；JS 编排层两者几乎一样。若把「外部约 1500 行黑盒 + 停更风险」计入长期维护成本，自写并不更重，且行为完全可控。

可选的折中做法：先用社区库在自用设备上花几分钟确认「中文引擎可用、音质可接受」，确认后再自写正式模块，库不进入最终依赖。
