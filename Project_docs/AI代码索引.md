# AI 代码索引

> 用途：给 AI 编程提供“先看索引、再按需打开文件”的入口，减少全仓搜索和重复阅读。
>
> 使用顺序：
> 1. 在本文件定位功能点对应的入口、Hook、服务与测试。
> 2. 只打开链接指向的文件，先看文件头注释与导出函数。
> 3. 修改前对照「跨模块约定」与对应「修改路径」。
> 4. 代码是唯一真相源；文档与代码冲突时以代码为准，并同步修正本文件。
>
> 历史资料：`上一版阅读器设计参考文档/` 是上一版阅读器设计参考，只用于追溯，不代表当前实现。原 `plans/` 已由本文件取代并删除。

## 1. 项目速览

- 形态：React Native 0.87.1 + React 19 + TypeScript，Android 端本地 TXT 小说阅读与听书应用。
- 核心依赖：`@op-engineering/op-sqlite`（数据库）、`react-native-blob-util`（文件与下载）、`@react-native-documents/picker`（选文件）、`@react-navigation/native-stack`（路由）、`@callstack/slider`（滑块）、`react-native-svg`（图标）。
- 应用入口：[`App.tsx`](../App.tsx:28)，根栈有 `Shelf` / `Reader` / `Settings` / `AudioManager` / `AiProofread` 五页，路由参数见 [`navigation.types.ts`](../src/navigation/types/navigation.types.ts:15)（`Settings` 可带 `tab` 初始 tab，`SettingsTabKey` 定义在同文件；`AiProofread` 可带一本书预选）。
- 启动初始化：[`appInit.ts`](../src/services/common/appInit.ts:20) → [`getDb()`](../src/db/index.ts:23)（打开数据库并迁移）→ [`ensureReaderSettings()`](../src/db/readerSettingsRepo.ts:93) → [`ensureListenSettingsDefaults()`](../src/services/common/listenSettings.ts) + [`loadListenSettings()`](../src/services/common/listenSettings.ts) → [`loadProofreadConfig()`](../src/services/proofread/proofreadConfigStore.ts:1)（AI 精校配置预热，首次生成并固定 `clientId`） → [`clearPlaybackCaches()`](../src/services/reader/tts/playbackCache.ts)（清空播放缓存目录，下载音频不受影响）。初始化幂等，失败不缓存。
- 平台边界：系统 TTS 与本地音频播放的原生模块只在 Android 实现；iOS 工程目录存在，但没有对应 TTS/播放器原生实现。
- 常用命令：
  ```bash
  npx tsc --noEmit
  npx eslint src
  npx jest --runInBand --silent
  npm run build:apk
  ```
  修改 Kotlin 原生模块后需要重新安装 App：`npm run android`。不传 `--device` 时 CLI 会把 `adb devices` 的设备逐个安装、判空则自动启动 AVD 模拟器；要固定真机用 `npm run android:device -- <adb devices 第一列>`（等价 `react-native run-android --appIdSuffix debug --device <序列号>`，见 README「Android」）。
- 自用 APK 打包：`npm run build:apk` = `cd android && gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a`，产物 `android/app/build/outputs/apk/release/app-release.apk`。签名来自 `android/keystore.properties`（`storeFile=release.keystore` 相对 `android/app/`）+ `android/app/release.keystore`，两者不入库；缺 properties 时 release 回退 debug 签名。详见 README「打包 release APK（个人安装）」。
- 安装包与调试包共存：debug 的 [`applicationIdSuffix ".debug"`](../android/app/build.gradle:121)（`android/app/build.gradle` 的 `buildTypes.debug`）使 debug 包名为 `com.aireaderrn.debug`、release 为 `com.aireaderrn`，同一手机可同时安装；debug 桌面显示名 `AiReaderRN Debug` 由 `android/app/src/debug/res/values/strings.xml` 覆盖 `app_name` 实现（debug 源集资源优先级高于 main）；两者数据目录随包名隔离。详见 README「安装与升级」。

## 2. 目录结构

```text
AiReaderRN/
├── App.tsx                         # 根组件：安全区、导航、启动初始化
├── __tests__/                      # Jest 单元测试（按业务模块对应源码）
├── Project_docs/AI代码索引.md       # 本文件：AI 代码导航与实现索引
├── docs/                           # 外部语音服务接口文档
├── 上一版阅读器设计参考文档/        # 上一版 V2 设计/规格资料（历史参考）
├── android/                        # 原生工程；个人发布签名 android/keystore.properties + app/release.keystore（均不入库）
├── android/app/src/debug/res/values/strings.xml  # debug 源集覆盖 app_name：桌面显示名 AiReaderRN Debug（与 release 共存）
├── android/app/src/main/java/com/aireaderrn/
│   ├── MainApplication.kt          # 注册 TtsPackage
│   └── tts/                        # TtsModule / TtsPlayerModule / TtsPackage
└── src/
    ├── assets/icons/               # svg 图标资源（play / pause / download / delete / expand / reload / settings；不写死 fill）
    ├── components/                 # 跨页面共用展示组件（ActionIcon / SettingIcon / TtsSpeedStepper）
    ├── db/                         # SQLite 连接、迁移与各业务仓储
    │   └── types/                  # 数据库内部类型
    ├── hooks/                      # 跨页面共用 Hook
    ├── navigation/types/           # 路由参数类型
    ├── screens/                    # 页面：仅放页面装配、页面专属 Hook/组件/类型
    │   ├── ShelfScreen/            # 书架页
    │   ├── ReaderScreen/           # 阅读页
    │   ├── SettingsScreen/         # 设置页：听书设置 + 缓存管理 + 壁纸管理 + 精校设置 tab
    │   ├── AudioManagerScreen/     # 音频管理页：章节 / 句子下载与队列控制
    │   └── AiProofreadScreen/      # AI 精校页：模型测试 + 选书 + 开始 / 停止与进度 + 结果下载导入书架
    ├── theme/                      # 全局主题配色：colors.ts 导出 BRAND_COLORS（绿白主题）
    ├── services/                   # 不依赖 React 的业务逻辑，按使用场景归档
    │   ├── audio/                  # 音频下载：路径、下载队列、音频库（下载 / 删除 / 试听）
    │   ├── common/                 # 多场景共用：书键、解析状态、设置、流式解析
    │   ├── reader/                 # 阅读页：排版、锚点、书签、外观与壁纸、听书与 TTS
    │   ├── settings/               # 设置页：音色缓存与音色响应解析
    │   ├── shelf/                  # 书架：扫描、导入、删除、本机精校（polish/：规则 + 分片调度）、源书解码、文件工具
    │   └── proofread/              # AI 精校：接口封装、配置状态、纯规则与常量、结果导入书架
    └── types/                      # 跨业务公共类型（.types.ts）
```

目录职责补充：

- `src/screens/<页面>/hooks/`：只服务该页面的 Hook；`src/hooks/` 只放两个及以上页面共用的 Hook。
- `src/screens/<页面>/modules/`：页面内部组件，每个组件独立目录并与 `styles.ts` 成对；模块内部共享 TSX 放该模块的 `modules/`，共享 TS 放该模块的 `common/`。
- `src/services/<场景>/`：纯 JS 业务逻辑按实际使用场景归档；被两个及以上场景共用的放 `src/services/common/`；不提前建空目录。
- `src/theme/`：全局主题配色，[`colors.ts`](../src/theme/colors.ts:1) 导出的 `BRAND_COLORS` 是主题绿唯一来源；页面样式与常量引用 token，不写死品牌色十六进制值。
- `src/types/*.types.ts`：只放跨业务类型；页面专属类型放页面 `types/`，业务内部类型放业务目录的 `types/`。
- 常量统一使用 `.constants.ts` 后缀，如 [`footer.constants.ts`](../src/screens/ReaderScreen/modules/ReaderFooter/footer.constants.ts:1)、[`readerStyle.constants.ts`](../src/services/reader/readerStyle.constants.ts:1)、[`listenSettings.constants.ts`](../src/services/common/listenSettings.constants.ts:1)。
- 阅读壁纸归档：`src/services/reader/wallpaper/` 归 `reader/` 而非 `common/`——壁纸是阅读外观资源，设置页只是它的管理入口；目录内按职责四个文件：`wallpaperPaths`（目录 / 路径 / URI / 文件名）、`wallpaperRules`（排布与顺序纯函数）、`wallpaperImporter`（选图与导入）、`wallpaperStore`（公共状态）。

## 3. 功能到代码速查

### 3.1 书架：扫描、导入、删除

- 页面入口：[`ShelfScreen`](../src/screens/ShelfScreen/index.tsx:25)；数据与操作：[`useShelfBooks`](../src/screens/ShelfScreen/hooks/useShelfBooks.ts:26)。
- 扫描：[`listShelfBooks()`](../src/services/shelf/shelfScanner.ts:15) 只扫描应用私有目录 `DocumentDir/books/` 第一层的 `.txt`；条目 `id` 是绝对路径，`name` 去掉后缀，大小由 [`formatFileSize()`](../src/services/shelf/formatFileSize.ts:8) 格式化。
- 导入：[`importBookFromPicker()`](../src/services/shelf/bookImporter.ts:16) → [`pickTxtFile()`](../src/services/shelf/txtPicker.ts:16) 选择 TXT → 校验扩展名 → [`getTargetPath()`](../src/services/shelf/booksDir.ts:21) 生成不冲突文件名 → 复制到 `books/` → 启动解析并重新扫描。用户取消返回 `null`。
- 删除：[`deleteBook()`](../src/services/shelf/bookRemover.ts:15) 删除原书、派生正文、解析记录与已下载音频（[`deleteBookAudio()`](../src/services/audio/audioLibrary.ts)）；页面再调用 [`clearBookParse()`](../src/services/common/bookParseStore.ts:158) 清理内存状态并重新扫描。
- 打开阅读：[`ShelfScreen.handleOpen`](../src/screens/ShelfScreen/index.tsx:39) 先 [`startBookParse()`](../src/services/common/bookParseStore.ts:176)，再跳转 `Reader`。
- 组件：[`ShelfBookRow`](../src/screens/ShelfScreen/modules/ShelfBookRow/index.tsx:23)、[`BookMoreSheet`](../src/screens/ShelfScreen/modules/BookMoreSheet/index.tsx:16)。菜单中「本机精校」另存新书，「AI精校」跳 AI 精校页并预选该书（见 3.12）。书架页由 [`useShelfBooks`](../src/screens/ShelfScreen/hooks/useShelfBooks.ts:1) 的 `useFocusEffect` 在返回时重新扫描（AI 精校页导入新书后返回即可见；首次进入仍走挂载扫描，不重复扫）。
- 本机精校（纯代码，独立分支模块）：入口 [`BookMoreSheet`](../src/screens/ShelfScreen/modules/BookMoreSheet/index.tsx:16) → 页面 Hook [`useBookPolish`](../src/screens/ShelfScreen/hooks/useBookPolish.ts:20) → 服务 [`polishBookCopy`](../src/services/shelf/bookPolisher.ts:102)。源书只读，输出 `books/{原名}_本机精校版.txt`，重名经 [`getTargetPath`](../src/services/shelf/booksDir.ts:21) 追加序号；精校中行内显示百分比与「取消」，成功后启动新书解析并刷新书架。
- 分片调度（不卡 UI 的关键）：[`sliceRunner.ts`](../src/services/shelf/polish/sliceRunner.ts:17) 按字符批 `POLISH_SLICE_CHARS=32KB`、行批 `POLISH_SLICE_LINES=2000` 切片，[`sliceTextChunks`](../src/services/shelf/polish/sliceRunner.ts:82) / [`sliceLines`](../src/services/shelf/polish/sliceRunner.ts:116) 在片间 `setTimeout(0)` 让出主线程、上报进度、检查取消并抛出 [`PolishCancelledError`](../src/services/shelf/polish/sliceRunner.ts:23)。**规则里禁止**：大数组 `shift/unshift`、长串反复 `+=`、每行重建正则。
  - 规则流水线 [`polishText`](../src/services/shelf/polish/polishText.ts:43)（异步）：[`normalizeText`](../src/services/shelf/polish/normalizeText.ts:132)（BOM / 零宽 / 控制字符 / CRLF / 空白 / 空行）→ [`normalizeWidth`](../src/services/shelf/polish/normalizeWidth.ts:191)（全角字母数字转半角、中文语境半角标点转全角、省略号统一）→ [`repairHeadings`](../src/services/shelf/polish/repairHeadings.ts:232)（行内标题与粘连标题拆成独立行）→ [`joinSentenceLines`](../src/services/shelf/polish/joinSentenceLines.ts:81)（一句话内汉字之间的换行符去掉；两侧任一是空行或标题行则跳过；可用 `options.mergeSentenceLines=false` 关闭）→ [`repairParagraphs`](../src/services/shelf/polish/repairParagraphs.ts:159)（超长行复用 [`splitSentences`](../src/services/reader/chapterLayout.ts:99) 分句，对话独立成段，无标点硬切）→ [`generateChapters`](../src/services/shelf/polish/generateChapters.ts:78)（无标题且超过 3000 字按段落切章插入 `第N章`）。顺序约束：`joinSentenceLines` 必须在 `repairParagraphs` 之前，合并出的超长行由其按句标点重分段，才能保持「每段 ≤ 200 字」与二次精校幂等。每条规则同时导出「行处理器」`createXxxProcessor()`（`push(line)` / `finish()`），同步入口与分片调度共用同一套逐行实现，整篇与分片结果一致。
  - 阈值与标题规则集中在 [`polish.constants.ts`](../src/services/shelf/polish/polish.constants.ts:1)；标题判定 [`headingRules.ts`](../src/services/shelf/polish/headingRules.ts:10) 与解析器同口径；类型见 [`polish.types.ts`](../src/services/shelf/polish/types/polish.types.ts:1)。
  - 不变量：源书只读、不写数据库、不改解析与阅读链路；新书统一 UTF-8 无 BOM / LF；先空文件再 256KB 分块追加，失败或取消只清理目标半成品；流水线全程保持「行数组」形态、最后只 join 一次；规则确定且二次精校幂等。
  - 测试相关：[`textPolish.test.ts`](../__tests__/textPolish.test.ts:1)、[`bookPolisher.test.ts`](../__tests__/bookPolisher.test.ts:1)。
  - 文本精校规则规范（供后端/其他语言实现使用的纯规则说明：输入输出契约、6 条规则逐条判定、阈值、字符集与回归样例）：[本机精校规则说明](./本机精校规则说明.md)。
- 测试相关：[`bookRemover.test.ts`](../__tests__/bookRemover.test.ts)。

### 3.2 流式解析、章节索引与正文读取

- 解析编排状态：[`bookParseStore.ts`](../src/services/common/bookParseStore.ts:176)。按 `book.id` 保存状态并通过订阅通知页面；`restoreParsedBook` 只查数据库缓存，`startBookParse` 在后台发起解析；状态只发布“正文已写全且章节已入库”的章节。
- 流式解析主链：[`parseBookFileStream()`](../src/services/common/parse/bookFileParser.ts:45)：
  - 读 128KB 文件头 → [`detectEncoding()`](../src/services/common/parse/encodingDetector.ts:117) 判断 UTF-8 / GB18030 / UTF-16；
  - 按 64KB 分块读取 → [`createDecoder()`](../src/services/common/parse/textDecoder.ts:25) 流式解码 → [`createStreamNormalizer()`](../src/services/common/parse/textDecoder.ts:73) 跨块处理 BOM 与 CRLF；
  - [`createChapterScanner()`](../src/services/common/parse/chapterIndexBuilder.ts:34) 增量扫描标题；首标题前正文归入“开篇”，识别不到标题时整书作为一章；
  - 封章时把字符偏移换算为派生正文字节区间 `cacheStart/cacheEnd`，回调 `onTextChunk` 与 `onChapterSealed`。
- 派生正文：[`derivedText.ts`](../src/services/common/parse/derivedText.ts:28) 把规范化 UTF-8 正文顺序追加到 `text/{bookKey}.txt`；路径由 [`getBookKey()`](../src/services/common/bookKey.ts:12) 生成（文件名去 `.txt`）。
- 章节索引仓储：[`parsedBookRepo.ts`](../src/db/parsedBookRepo.ts:35)：[`findParsedBook`](../src/db/parsedBookRepo.ts:35) 校验缓存（文件大小 + 修改时间 + `books.complete = 1`），[`beginParsedBook`](../src/db/parsedBookRepo.ts:57)、[`saveSealedChapter`](../src/db/parsedBookRepo.ts:83)、[`finishParsedBook`](../src/db/parsedBookRepo.ts:106)、[`loadChapters`](../src/db/parsedBookRepo.ts:125)、[`deleteParsedBook`](../src/db/parsedBookRepo.ts:145)。
- 阅读侧取正文：[`readChapterText()`](../src/services/reader/chapterReader.ts:78) 优先按章节字节区间从派生正文读取；区间不可用或文件缺失时回退到原书整本解码。
- 解析侧类型：[`parse.types.ts`](../src/types/parse.types.ts:11)（`ParsedChapter` / `ParsedChapterSpan` / `BookParseState`）、[`parse/types/parse.types.ts`](../src/services/common/parse/types/parse.types.ts:16)（回调、分章器、写入器接口）。
- 必须保持的不变量：
  1. 只持久化已封章；末章边界未知时只保留在内存。
  2. 派生正文只追加不改写，否则已入库的字节区间全部错位。
  3. 写入顺序固定为“先写派生正文文件，再写章节数据库”。
  4. 字符偏移用于分章与锚点，字节区间只用于派生正文切片，二者不混用。
  5. 删书时解析被取消的清理只在“该书仍处于删除态”时执行，避免误删同路径重新导入的新书。
- 测试相关：[`bookParser.test.ts`](../__tests__/bookParser.test.ts)、[`bookParseStore.test.ts`](../__tests__/bookParseStore.test.ts)、[`parsedBookRepo.test.ts`](../__tests__/parsedBookRepo.test.ts)、[`chapterReader.test.ts`](../__tests__/chapterReader.test.ts)。

### 3.3 阅读页：正文排版、翻章、目录与浮层

- 页面装配中心：[`ReaderScreen`](../src/screens/ReaderScreen/index.tsx:92)。页面负责组合各 Hook 与展示组件，业务逻辑在 services 与 hooks 中；背景分层为「白底 → 壁纸层 → 半透明色罩 → 正文」（壁纸见 3.11）。
- 正文加载与排版：[`useChapterContent`](../src/screens/ReaderScreen/hooks/useChapterContent.ts:25) → [`readChapterText`](../src/services/reader/chapterReader.ts:78) → [`layoutChapter`](../src/services/reader/chapterLayout.ts:181)。`layoutChapter` 先用 [`splitParagraphs`](../src/services/reader/chapterLayout.ts:56) 分段，再用 [`splitSentences`](../src/services/reader/chapterLayout.ts:99) 分句；排版由 [`chapterLayoutCache.ts`](../src/services/reader/chapterLayoutCache.ts:34) 按 `bookId + chapterStart` 缓存最近一章，阅读页与听书播放器共用。
- 正文渲染：[`ReaderBody`](../src/screens/ReaderScreen/modules/ReaderBody/index.tsx:20) 渲染 `FlatList`，[`ReaderParagraph`](../src/screens/ReaderScreen/modules/ReaderParagraph/index.tsx:20) 按句渲染并处理朗读高亮、书签跳转高亮、段落书签整段下划线与段首图标。
- 滚动与定位：[`useBodyScroll`](../src/screens/ReaderScreen/hooks/useBodyScroll.ts:33) 提供 `scrollToParagraph` / `scrollToTop` / `scrollToIndexFailed` 估算偏移与有限重试；[`useReaderScrollbar`](../src/screens/ReaderScreen/hooks/useReaderScrollbar.ts:26) + [`ReaderScrollbar`](../src/screens/ReaderScreen/modules/ReaderScrollbar/index.tsx:18) 显示常显滚动条；[`estimateChapterContentHeight`](../src/services/reader/readerScrollMetrics.ts:92) 估算内容高度，[`findParagraphAtViewportCenter`](../src/services/reader/readerScrollMetrics.ts:138) 按滚动偏移求视窗垂直中线所在段落。
- 浮层与手势：[`useReaderChrome`](../src/screens/ReaderScreen/hooks/useReaderChrome.ts:26) 控制顶栏/翻章栏显隐，[`useSlideVisibility`](../src/screens/ReaderScreen/hooks/useSlideVisibility.ts:21) 做滑入滑出动画，[`useBodyTapGesture`](../src/screens/ReaderScreen/hooks/useBodyTapGesture.ts:25) 区分点击正文与滚动。
- 页面模块：
  - [`ReaderHeader`](../src/screens/ReaderScreen/modules/ReaderHeader/index.tsx:16)、[`ReaderFooter`](../src/screens/ReaderScreen/modules/ReaderFooter/index.tsx:15)、[`ReaderHint`](../src/screens/ReaderScreen/modules/ReaderHint/index.tsx:27)、[`ReaderActionBar`](../src/screens/ReaderScreen/modules/ReaderActionBar/index.tsx:52)。
  - [`ReaderDrawer`](../src/screens/ReaderScreen/modules/ReaderDrawer/index.tsx:50)：左侧抽屉，面板为上「内容」下「目录 / 书签 tab」布局，tab 栏自带底部安全区避让；面板内不设关闭按钮，关闭只靠遮罩点击与 Android 返回键。内含 [`CatalogTab`](../src/screens/ReaderScreen/modules/ReaderDrawer/CatalogTab.tsx:30) 与 [`BookmarksTab`](../src/screens/ReaderScreen/modules/ReaderDrawer/BookmarksTab.tsx:18)。
  - [`ReaderSettingsSheet`](../src/screens/ReaderScreen/modules/ReaderSettingsSheet/index.tsx:136) 负责阅读外观弹窗（壁纸行只留齿轮入口，壁纸展示与排序都在设置页）；[`ReaderListenButton`](../src/screens/ReaderScreen/modules/ReaderListenButton/index.tsx:19) 与 [`ReaderListenSheet`](../src/screens/ReaderScreen/modules/ReaderListenSheet/index.tsx:19) 负责听书悬浮按钮与暂停设置栏。
- 章节跳转与目录/书签编排：[`useReaderNavigation`](../src/screens/ReaderScreen/hooks/useReaderNavigation.ts:21) 统一“目录 / 上一章 / 下一章 / 书签跳转”，跳章统一从章首开始；[`useBookmarks`](../src/screens/ReaderScreen/hooks/useBookmarks.ts:35) 负责书签读写状态。
- 页面专属类型：`readerChrome.types.ts`（顶栏/翻章栏/空态）、`readerDrawer.types.ts`（抽屉/目录/书签 tab）、`readerBody.types.ts`、`readerNavigation.types.ts` 等；类型按业务拆分，不按 hooks/components 分层。
- 测试相关：[`chapterLayout.test.ts`](../__tests__/chapterLayout.test.ts)、[`readerScrollMetrics.test.ts`](../__tests__/readerScrollMetrics.test.ts)。

### 3.4 阅读进度与恢复

- 统一锚点模型：[`ReadingAnchor`](../src/types/reader.types.ts:15) 为 `{ chapterStart, chapterIndex, sentenceIndex }`；锚点换算全部在 [`readingAnchor.ts`](../src/services/reader/readingAnchor.ts:12)（`countSentences` / `clampSentenceIndex` / `findParagraphBySentence` / `paragraphStartSentence` / `getSentenceText`）。
- 保存：[`useReadingProgress`](../src/screens/ReaderScreen/hooks/useReadingProgress.ts:24) 在用户滚动后把“可视区最小段落的起始句”去抖 500ms 写库；目录/翻章/书签跳转立即保存目标锚点；切后台、卸载、换书前通过 [`useDebouncedSave`](../src/screens/ReaderScreen/hooks/useDebouncedSave.ts:27) 强制 flush。相同锚点重复上报直接忽略。
- 恢复：[`useReadingRestore`](../src/screens/ReaderScreen/hooks/useReadingRestore.ts:26) 等进度与章节就绪后，优先按 `chapterStart` 找章；解析中找不到先等待；彻底失效时按 `chapterIndex` 夹取。句序号换算段落下标后滚动到段顶；定位期间用 `restoringRef` 禁止进度写回，解锁延迟 `RESTORE_WINDOW = 300ms`。
- 持久化：[`readingProgressRepo.ts`](../src/db/readingProgressRepo.ts:26) 的 `reading_progress` 表，每本书一条，主键 `book_key`；表定义见迁移 v3。
- 边界：正文被重新解析/整理导致 `chapterStart` 变化时，旧进度可能失效，当前没有自动清理机制。
- 测试相关：[`readingAnchor.test.ts`](../__tests__/readingAnchor.test.ts)、[`readingProgressRepo.test.ts`](../__tests__/readingProgressRepo.test.ts)。

### 3.5 段落级书签

- 数据读写：[`useBookmarks`](../src/screens/ReaderScreen/hooks/useBookmarks.ts:35) → [`bookmarkRepo.ts`](../src/db/bookmarkRepo.ts:16)（`listBookmarks` / [`addBookmark`](../src/db/bookmarkRepo.ts:37) / [`removeBookmark`](../src/db/bookmarkRepo.ts:58)）。书签按段落收藏，`sentenceIndex` 保存段落首句序号作为定位锚点；历史句级书签按段落下标映射，不改变数据库表结构。
- 摘录：[`createBookmarkExcerpt()`](../src/services/reader/bookmarkText.ts:16) 对整段文本截取最多 60 字，与章节标题一起作为收藏时快照，书签列表不读正文。
- 交互：点正文呼出 [`ReaderActionBar`](../src/screens/ReaderScreen/modules/ReaderActionBar/index.tsx:52)，拖动正文立即隐藏操作栏；书签目标取“视窗垂直中线所在段落”（[`findParagraphAtViewportCenter`](../src/services/reader/readerScrollMetrics.ts:138)），添加书签只写库、不跳转、不高亮；取消书签清理该段全部书签记录。
- 跳转：[`BookmarksTab`](../src/screens/ReaderScreen/modules/ReaderDrawer/BookmarksTab.tsx:18) 支持跳转与二次确认删除；跳转复用 [`useReadingRestore.jumpToAnchor`](../src/screens/ReaderScreen/hooks/useReadingRestore.ts:64) 并写入进度，目标段落首句即落点段顶。
- 样式：已收藏段落整段显示琥珀色加粗下划线，段落第一行左侧绝对定位单个 🔖 图标（同段只显示一个）；书签跳转高亮、朗读高亮都在 [`ReaderParagraph`](../src/screens/ReaderScreen/modules/ReaderParagraph/index.tsx:20) / 其 [`styles.ts`](../src/screens/ReaderScreen/modules/ReaderParagraph/styles.ts:23) 中处理。
- 限制：书签只按段落收藏，不支持段内句级收藏（点句选中 V09 未实现）。
- 测试相关：[`bookmarkRepo.test.ts`](../__tests__/bookmarkRepo.test.ts)、[`bookmarkText.test.ts`](../__tests__/bookmarkText.test.ts)、[`readerScrollMetrics.test.ts`](../__tests__/readerScrollMetrics.test.ts)。

### 3.6 阅读外观设置

- 状态与落盘：[`useReaderSettings`](../src/screens/ReaderScreen/hooks/useReaderSettings.ts:24) 持有全局单份设置，更新后通过 [`useDebouncedSave`](../src/screens/ReaderScreen/hooks/useDebouncedSave.ts:27) 去抖 300ms 调 [`saveReaderSettings`](../src/db/readerSettingsRepo.ts:82)；启动时由 `appInit` 写入默认值。
- 默认值与取值范围：[`readerStyle.constants.ts`](../src/services/reader/readerStyle.constants.ts:17)（背景/字体色板、字体粗细档位、字号/行高/段距/透明度范围）。
- 样式计算：[`readerStyle.ts`](../src/services/reader/readerStyle.ts:56) 的 `getReaderBackground`（颜色按透明度与白色混合成实色，用作顶栏 / 翻章栏遮挡底色）、[`getReaderScrimColor`](../src/services/reader/readerStyle.ts:71)（`rgba` 半透明色罩，叠在壁纸之上、正文之下）与 [`getReaderTextStyle`](../src/services/reader/readerStyle.ts:82)（字号、行高、段距、字体色与粗细）；数值步进由 [`stepValue()`](../src/services/reader/readerStyle.ts:21) 统一夹取。无壁纸时白底 + 色罩与实色混合结果一致，透明度越低越能透出壁纸。
- 持久化：[`readerSettingsRepo.ts`](../src/db/readerSettingsRepo.ts:57) 的 `reader_settings` 表，主键 `id = 1` 的全局单行；字段见迁移 v5、v6。
- 页面：[`ReaderSettingsSheet`](../src/screens/ReaderScreen/modules/ReaderSettingsSheet/index.tsx:136) 八项设置（背景色、壁纸入口、背景透明度、字体大小、字体粗细、字体颜色、行间距、段间距），内部 `ColorRow`、`StepperRow` 复用；步进逻辑集中在 `StepperRow`，不再为每个字段写单独 step 函数；壁纸行只保留齿轮入口（`onOpenWallpaperManager`），不再持有壁纸列表与排序回调。
- 测试相关：[`readerStyle.test.ts`](../__tests__/readerStyle.test.ts)、[`readerSettingsRepo.test.ts`](../__tests__/readerSettingsRepo.test.ts)。

### 3.7 听书模式与独立播放器

- 播放器位置：核心在 [`listenPlayer.ts`](../src/services/reader/listen/listenPlayer.ts:1)，是模块级单例，不依赖 React；状态 `{ listening, paused, position }` 只存在内存。
- 对外动作：[`startListen`](../src/services/reader/listen/listenPlayer.ts:349) → [`beginSequence`](../src/services/reader/listen/listenPlayer.ts:319) → [`playSequence`](../src/services/reader/listen/listenPlayer.ts:181)；听书模式下点句调用 [`playFrom`](../src/services/reader/listen/listenPlayer.ts:369)；暂停/继续/停止为 [`pauseListen`](../src/services/reader/listen/listenPlayer.ts:377)、[`resumeListen`](../src/services/reader/listen/listenPlayer.ts:410)、[`stopListen`](../src/services/reader/listen/listenPlayer.ts:461)。
- 连播规则：
  - 每句朗读前先更新 `position`（先高亮后朗读），调用 `speakText(text, nextText)`，resolve 视为读完一句；空句跳过。
  - 当前章末自动切下一章第 0 句；解析中最后一个已封章读完时等待下一章封章，不提前退出；全书读完或朗读/读章失败统一退出听书模式并通过 `subscribeListenError` 通知 UI。
  - 会话号 `session` 在开始/点句/暂停/停止时自增，所有 `await` 后校验有效性，防止旧循环继续推进。
- 暂停与继续：暂停优先调用 [`pauseTts`](../src/services/reader/tts/ttsClient.ts:124) 挂起当前句并保留进度；引擎不支持或失败时停止当前发声，继续时从头重读当前句。继续时若引擎可续播且音频配置未变，则调用 [`resumeTts`](../src/services/reader/tts/ttsClient.ts:149) 并重开预取窗口，否则从保留位置重读当前句。
- 预取：窗口与下一章等待在 [`listenPrefetch.ts`](../src/services/reader/listen/listenPrefetch.ts:183)，通过 `getEnginePrefetchCount(settings)` 取当前引擎预取句数；[`resolveNextChapter`](../src/services/reader/listen/listenPrefetch.ts:59) 负责跳过空章、等待解析封章；通过 `isSessionActive` 回调保持停止/暂停后旧任务立即失效。
- UI 绑定：[`useListenMode`](../src/screens/ReaderScreen/hooks/useListenMode.ts:38) 用 `useSyncExternalStore` 订阅播放器，只有“播放章起点 === 当前显示章起点”时返回 `speakingSentence` 供高亮，其余情况不显示跨章高亮；错误订阅后弹 `Alert`，离开阅读页自动 `stopListen`。
- 视窗跟随：[`useListenViewFollow`](../src/screens/ReaderScreen/hooks/useListenViewFollow.ts:22)。跟字开关默认开启且只在页面内存中；同章在播放段变化时滚到段顶（同一段不重复滚动），跨章通过 `onSwitchChapter` 自动切换显示章；跟随滚动加锁，期间视窗回调不写阅读进度。
- 相关组件：[`ReaderListenButton`](../src/screens/ReaderScreen/modules/ReaderListenButton/index.tsx:19)（跟字开关 + 暂停按钮）、[`ReaderListenSheet`](../src/screens/ReaderScreen/modules/ReaderListenSheet/index.tsx:19)（暂停后设置栏、语速/引擎切换与停止听书；[`supportsTtsSpeed`](../src/services/common/listenSettings.ts) 为 false 时隐藏语速步进改为提示）。
- 句子上下文：`speakText(text, nextText, context)` 会带上 `{ bookKey, chapterStart, sentenceIndex }`（[`TtsSpeakContext`](../src/services/reader/tts/types/ttsEngine.types.ts)），供「音频播放」引擎定位已下载文件；其他引擎忽略。
- 错误通知：`subscribeListenError` 回调参数为 `{ code?, message, book }`；[`useListenMode`](../src/screens/ReaderScreen/hooks/useListenMode.ts) 收到 `code === 'missing'` 时弹窗提供「去下载」跳转 `AudioManager`。
- 测试相关：[`listenPlayer.test.ts`](../__tests__/listenPlayer.test.ts)。

### 3.8 TTS 统一架构与三个引擎

分层：业务只依赖 [`ttsClient.ts`](../src/services/reader/tts/ttsClient.ts:1)，它按 `ListenSettings.engineId` 懒创建并缓存当前引擎；引擎契约在 [`ttsEngine.types.ts`](../src/services/reader/tts/types/ttsEngine.types.ts:11)；具体实现由 [`createTtsEngine()`](../src/services/reader/tts/engines/index.ts:14) 分发到各适配层。

- 统一入口 [`ttsClient.ts`](../src/services/reader/tts/ttsClient.ts:1)：
  - [`speakText(text, nextText?)`](../src/services/reader/tts/ttsClient.ts:78)：新朗读递增 `generation`，串行 `prepare + speak`；`prepare` 返回后发现被停止/顶替则抛 `cancelled`。
  - [`pauseTts()`](../src/services/reader/tts/ttsClient.ts:124) / [`resumeTts()`](../src/services/reader/tts/ttsClient.ts:149)：暂停时记录音频配置快照；暂停期间切换引擎或修改音频参数会使旧音频作废，恢复失败返回 `false` 由播放器重读当前句。
  - [`stopTts()`](../src/services/reader/tts/ttsClient.ts:182)：递增代次并清暂停态；[`isTtsCancelled()`](../src/services/reader/tts/ttsClient.ts:190) 判断静默取消。
  - 引擎切换：`engineId` 变化时先 `stop()` 旧引擎，再按新 id 创建。
- 契约与错误码：`TtsEngine` 必选 `prepare / speak / stop`，可选 `prefetch / pause / resume`；错误码约定 `cancelled` 静默，`network` 表示服务不可用，`engine` 表示缓存/播放/引擎失败，其他错误由 UI 提示。
- 系统语音引擎：[`systemTtsEngine.ts`](../src/services/reader/tts/engines/systemTtsEngine.ts:43) 封装 `NativeModules.Tts`。Android 实现：
  - [`TtsModule.kt`](../android/app/src/main/java/com/aireaderrn/tts/TtsModule.kt:28)：`init` 初始化中文 TTS，`speak` 一次一句并支持 `queued` 预排下一句，`onDone` resolve，`stop` 以 `cancelled` 结算。
  - [`TtsPackage.kt`](../android/app/src/main/java/com/aireaderrn/tts/TtsPackage.kt:15) 注册 `TtsModule` 与 `TtsPlayerModule`，在 [`MainApplication.kt`](../android/app/src/main/java/com/aireaderrn/MainApplication.kt:21) 手动 `add(TtsPackage())`。
  - 原生模块约定：使用普通 `ReactPackage` + `ReactContextBaseJavaModule`，不走 codegen/TurboModule；实测 RN 0.87 bridgeless 下 app 自带的 TurboModule 规格在 JS 侧取不到句柄。修改 Kotlin 后必须重新安装 App，Metro 热更新不会更新原生代码。
- 共享层（播放缓存与下载队列共用）：
  - [`audioFetch.ts`](../src/services/reader/tts/audioFetch.ts)：`startAudioFetch(request, destPath, serviceName)` 发起 GET / POST 并落盘，统一把状态码非 2xx / 网络失败 / `CanceledFetchError` 归一为 `network` / `cancelled`；`LocalAudioRequest` 类型也定义在这里。
  - [`ttsPlayerNative.ts`](../src/services/reader/tts/ttsPlayerNative.ts)：原生 `TtsPlayer` 模块访问与错误归一（`requirePlayer` / `playLocalAudioFile` / `pauseLocalPlayer` / `resumeLocalPlayer` / `stopLocalPlayer` / `normalizePlaybackError`）。
  - [`ttsErrors.ts`](../src/services/reader/tts/ttsErrors.ts)：`createTtsError` / `isTtsError` / `isCanceledFetchError`。
- 本地音频共享内核：[`localAudioEngine.ts`](../src/services/reader/tts/engines/localAudioEngine.ts:167)。CloneTTS 与语气 TTS 都复用：
  - 文件缓存：`CacheDir/<cacheDir>/<双哈希缓存键><扩展名>`，不同引擎使用独立缓存子目录；同缓存键并发请求共享一次下载；配置变化通过缓存键生成新文件，避免误用旧音频。
  - 预取队列：`prefetch` 只下载不发声；普通预取严格 FIFO 串行（同一时刻一个请求），当前句/下一句属于紧急请求，可直接插队；`stop` 取消在途下载并清空队列。
  - 缓存上限：`MAX_CACHE_FILES = 30`，每成功下载 10 次触发一次旧文件清理。
  - 播放：调用 `NativeModules.TtsPlayer` 的 `playFile / preloadNext / pause / resume / stop`；当前句播放时把下一句文本交给引擎预加载，铺平句间间隔。
  - [`TtsPlayerModule.kt`](../android/app/src/main/java/com/aireaderrn/tts/TtsPlayerModule.kt:22) 使用 `MediaPlayer` 实现播放、下一句预加载与暂停/恢复/停止。
- CloneTTS 适配：[`cloneTtsEngine.ts`](../src/services/reader/tts/engines/cloneTtsEngine.ts:41) 只提供差异配置（导出 `CLONE_TTS_CONFIG`）：`GET {baseUrl}/api/tts?text=&speed=[&voice=]`，音频 `.wav`，缓存键为 `baseUrl|voice|speed|text`；默认音色不传 `voice`。
- 语气 TTS 适配：[`emotionTtsEngine.ts`](../src/services/reader/tts/engines/emotionTtsEngine.ts:106) 只提供差异配置（导出 `EMOTION_TTS_CONFIG`）：`POST {baseUrl}/emotion-tts` JSON，音频 `.mp3`；语速档位 `10 = 1.0x` 换算为倍率；情感模式 1/2/3 互斥下发 `emoAudioPrompt / emoVector / emoText` 中当前字段；[`buildEmotionRequestPayload()`](../src/services/reader/tts/engines/emotionTtsEngine.ts:59) 导出供单测断言。协议细节见 [`语气TTS接口文档.md`](../docs/语气TTS接口文档.md:1)。
- 引擎工厂：[`engines/index.ts`](../src/services/reader/tts/engines/index.ts:14) 的 `createTtsEngine` 增加 `'audiofile'` 分支；同时导出 `getAudioSourceConfig(engineId)`（下载队列取同一份在线引擎配置）与 `PLAYBACK_CACHE_DIRS`（播放缓存目录名，由引擎配置派生）。
- 测试相关：[`ttsClient.test.ts`](../__tests__/ttsClient.test.ts)、[`cloneTtsEngine.test.ts`](../__tests__/cloneTtsEngine.test.ts)、[`emotionTtsEngine.test.ts`](../__tests__/emotionTtsEngine.test.ts)、[`audioFetch.test.ts`](../__tests__/audioFetch.test.ts)、[`ttsPlayerNative.test.ts`](../__tests__/ttsPlayerNative.test.ts)。

### 3.9 听书设置、音色列表与设置页

- 设置状态：[`listenSettings.ts`](../src/services/common/listenSettings.ts:1) 是内存单例 + 订阅；默认值/引擎清单在 [`listenSettings.constants.ts`](../src/services/common/listenSettings.constants.ts:32)，默认 `DEFAULT_LISTEN_SETTINGS` 在 [`listenSettings.constants.ts`](../src/services/common/listenSettings.constants.ts:42)。
- 参数规整：`clampTtsSpeed` / `formatTtsSpeed` / `clampTtsPrefetchCount` / `formatTtsPrefetchCount`，以及按引擎取语速/预取数的 `getEngineSpeed`、`engineSpeedPatch`、`getEnginePrefetchCount` 均在 [`listenSettings.ts`](../src/services/common/listenSettings.ts:26)。语气 TTS 的浓度、模式、八维向量规整在 [`emotionTtsSettings.ts`](../src/services/common/emotionTtsSettings.ts:39)。
- 设置持久化：[`listenSettingsRepo.ts`](../src/db/listenSettingsRepo.ts:21) 的 `listen_settings` 表，主键 `id = 1` 的全局单行，各引擎字段平铺；[`loadListenSettingsRecord`](../src/db/listenSettingsRepo.ts:80)、[`saveListenSettingsRecord`](../src/db/listenSettingsRepo.ts:114)、[`ensureListenSettingsRecord`](../src/db/listenSettingsRepo.ts:122)。
- 设置页入口：[`SettingsScreen`](../src/screens/SettingsScreen/index.tsx:34) → [`ListenSettingsTab`](../src/screens/SettingsScreen/modules/ListenSettingsTab/index.tsx:31)（壁纸管理 tab 见 3.11、精校设置 tab 见 3.12）：
  - 外层负责引擎选择、试听状态、试听序号防竞态、离开页面停止试听；试听通过 `ttsClient.speakText(PREVIEW_TEXT)`。
  - CloneTTS 表单：[`CloneTtsForm.tsx`](../src/screens/SettingsScreen/modules/ListenSettingsTab/clonetts/CloneTtsForm.tsx:50)，读取 `GET {baseUrl}/api/voices`，音色解析 [`parseCloneTtsVoices`](../src/services/settings/ttsVoiceParsers.ts:12)。
  - 语气 TTS 表单：[`EmotionTtsForm.tsx`](../src/screens/SettingsScreen/modules/ListenSettingsTab/emotiontts/EmotionTtsForm.tsx:63)，读取 `GET {baseUrl}/voices`，音色解析 [`parseEmotionTtsVoices`](../src/services/settings/ttsVoiceParsers.ts:32)，模式选项与维度标签在 [`emotionTts.constants.ts`](../src/screens/SettingsScreen/modules/ListenSettingsTab/emotiontts/emotionTts.constants.ts:10)。
  - 共享 Hook：[`useVoiceList`](../src/screens/SettingsScreen/modules/ListenSettingsTab/common/useVoiceList.ts:36) 管理加载/就绪/错误状态，复用 [`ttsVoiceCache.ts`](../src/services/settings/ttsVoiceCache.ts:32) 的内存缓存与在途请求去重。
  - 共享组件：`ListenSettingsTab/modules/` 下的 `PreviewButton`、`StepperRow`、`ValueSliderRow`、`VoiceField`、`VoicePicker`；样式统一在 `ListenSettingsTab/styles.ts`。
- 下载引擎与语速判断：[`listenSettings.constants.ts`](../src/services/common/listenSettings.constants.ts) 的 `DOWNLOAD_ENGINE_OPTIONS` 由 `TTS_ENGINE_OPTIONS` 过滤派生（白名单 `AUDIO_SOURCE_ENGINE_IDS`）；`supportsTtsSpeed(engineId)`（[`listenSettings.ts`](../src/services/common/listenSettings.ts)）统一判断语速是否可调；`setDownloadEngine()` 复用 `updateListenSettings` 持久化 `downloadEngineId`。
- 相关类型：[`tts.types.ts`](../src/types/tts.types.ts:13)（`TtsEngineId`、`AudioSourceEngineId`、`ListenSettings`）、[`cloneTts.types.ts`](../src/types/cloneTts.types.ts:8)、[`emotionTts.types.ts`](../src/types/emotionTts.types.ts:8)、[`audio.types.ts`](../src/types/audio.types.ts)。
- 测试相关：[`listenSettings.test.ts`](../__tests__/listenSettings.test.ts)、[`ttsVoiceCache.test.ts`](../__tests__/ttsVoiceCache.test.ts)。

### 3.10 音频下载、音频库与音频播放

- 下载目录与文件名：[`audioPaths.ts`](../src/services/audio/audioPaths.ts)。下载音频放在 `DocumentDir/audio/{bookKey}/`，与播放缓存 `CacheDir/tts`、`CacheDir/tts-emotion` 不相交；文件名统一为 `{章节起点}_{句序号}{扩展名}`（`buildAudioFileName` / `buildAudioFilePath`），下载中的临时文件为 `{章节起点}_{句序号}.part`；`removeBookAudioDir` 递归删除本书目录。
- 下载请求复用：[`getAudioSourceConfig()`](../src/services/reader/tts/engines/index.ts) 返回 `CLONE_TTS_CONFIG` / `EMOTION_TTS_CONFIG`，下载队列与播放缓存引擎使用同一份协议、参数换算与请求构造。
- 下载队列：[`audioDownloadQueue.ts`](../src/services/audio/audioDownloadQueue.ts) 是模块级单例（`subscribeAudioQueue` / `getAudioQueueSnapshot` 供 `useSyncExternalStore`）。对外操作：`enqueueChapter`、`enqueueSentences(..., { force })`、`pauseAll`、`resumeAll`、`abortAll`、`retryFailed`、`retrySentence`、`resumeSentence`、`cancelSentenceTask`、`cancelChapterTasks`、`cancelBookTasks`。
  - 串行：同一时刻只跑一个请求；任务身份 `{ bookId, chapterStart, sentenceIndex }`，`bookKey` 由 `getBookKey` 现算，句文本入队时取自 `loadChapterLayout` + `getSentenceText`。
  - 写入顺序：写 `.part` → `fs.mv` 重命名（扩展名变化时删旧扩展名文件）→ `upsertAudioDownload`；失败与取消只清 `.part`。
  - 状态只在内存：`queued / downloading / paused / failed`；全部暂停作废在途尝试（`attempt` 递增）并转 `paused`；终止下载清空队列并清理 `.part`，已下载文件保留；下载完成移除队列项并递增 `revision`。
  - 进度：任务支持 `progress` 回调时更新 `progress`（0~1）；章节进度由页面按已下载记录数 / 章节总句数展示。
- 音频库：[`audioLibrary.ts`](../src/services/audio/audioLibrary.ts)。`loadBookAudioOverview`（已下载记录与占用）、`countChapterSentences`（复用 `loadChapterLayout` + `countSentences`）、`deleteSentenceAudio` / `deleteChapterAudio` / `deleteBookAudio` / `clearAllAudio`（先删文件再删记录并取消对应队列任务）、`previewSentenceAudio` / `stopAudioPreview`（直接用 `ttsPlayerNative`）。
- 播放缓存自动清理：[`playbackCache.ts`](../src/services/reader/tts/playbackCache.ts) 的 `clearPlaybackCaches()` 在 `appInit` 启动时调用，目录取自 `PLAYBACK_CACHE_DIRS`；运行期仍保留 `localAudioEngine` 的 30 个文件上限滚动清理。
- 音频播放引擎：[`audioFileEngine.ts`](../src/services/reader/tts/engines/audioFileEngine.ts)。按 `TtsSpeakContext` 查 `audio_downloads` → 校验文件存在 → `playLocalAudioFile`；缺记录 / 缺文件 / 缺上下文抛 `code = 'missing'` 与 `MISSING_AUDIO_MESSAGE`；不实现预取与语速。
- 持久化：[`audioDownloadRepo.ts`](../src/db/audioDownloadRepo.ts)（`upsertAudioDownload` / `listBookDownloads` / `findSentenceDownload` / 删除 / `clearAllDownloads` / `getAudioBookStats`）；只存 `extension`，不存完整文件名。
- 页面：
  - [`AudioManagerScreen`](../src/screens/AudioManagerScreen/index.tsx) + [`useAudioManager`](../src/screens/AudioManagerScreen/hooks/useAudioManager.ts)：下载引擎选择、汇总（已下载句数 / 占用 / 常显的队列计数行）、全部暂停 / 全部继续 / 终止下载、章节列表与展开句子、下载本章 / 删除本章、单句下载 / 试听 / 重新生成 / 删除 / 重试 / 继续 / 取消、批量选择（全选、下载所选、删除所选）、右上角「批量选择」切「返回」。
  - 章节总句数按需计算：章节行渲染 / 展开 / 发起下载时请求，`useAudioManager` 内串行排版；`snapshot.revision` 变化时刷新已下载记录。
  - [`AudioChapterItem`](../src/screens/AudioManagerScreen/modules/AudioChapterItem.tsx)：章节行与句子行的展示与动作按钮；`AudioManagerScreen/types/audioManager.types.ts` 定义操作集合与行属性。
  - 图标、勾选框与配色：图标统一走 [`ActionIcon`](../src/components/ActionIcon/index.tsx)（资源在 `src/assets/icons/`，文件名英文语义名且不写死 `fill`）；勾选框用 [`Checkbox`](../src/screens/AudioManagerScreen/modules/Checkbox.tsx)；本页配色 token 集中在 [`styles.ts`](../src/screens/AudioManagerScreen/styles.ts) 顶部 `PAGE_COLORS`，绿色引用 [`BRAND_COLORS`](../src/theme/colors.ts:12)（主色 `#10B981` 填充、`PRIMARY_TEXT #059669` 文字与图标）。
  - 入口：[`ReaderActionBar`](../src/screens/ReaderScreen/modules/ReaderActionBar/index.tsx:52) 固定两行布局（上行：听书 / 音频下载；下行：目录 / 书签 / 设置），上行「音频下载」回调 `onPressAudioDownload` 跳 `AudioManager`；原「更多」面板与「精校」示例入口已移除。设置页 [`CacheManagerTab`](../src/screens/SettingsScreen/modules/CacheManagerTab/index.tsx) 按书展示占用与句数，支持清空单本 / 全部与进入该书音频管理页。
  - 听书设置 UI：`ListenSettingsTab` 增加「音频播放」提示分支；`ReaderListenSheet` 在 `supportsTtsSpeed` 为 false 时显示「音频播放不支持语速调整」。
- 限制：书籍重新解析导致 `chapterStart` 变化后，旧下载记录成为失效数据（仍计入占用空间），可用「删除本章 / 清空本书 / 设置页全部清空」清理；下载队列串行，不提供并发调节。
- 测试相关：[`audioPaths.test.ts`](../__tests__/audioPaths.test.ts)、[`audioFetch.test.ts`](../__tests__/audioFetch.test.ts)、[`ttsPlayerNative.test.ts`](../__tests__/ttsPlayerNative.test.ts)、[`audioFileEngine.test.ts`](../__tests__/audioFileEngine.test.ts)、[`audioDownloadRepo.test.ts`](../__tests__/audioDownloadRepo.test.ts)、[`audioDownloadQueue.test.ts`](../__tests__/audioDownloadQueue.test.ts)。

### 3.11 阅读背景壁纸（上传 / 启用 / 排序 / 阅读页展示）

- 数据与文件：`wallpapers` 表（迁移 v12，见 §4）+ 私有目录 `DocumentDir/wallpapers/`（[`wallpaperPaths.ts`](../src/services/reader/wallpaper/wallpaperPaths.ts:12)，`WALLPAPERS_DIR` / `ensureWallpapersDir` / `getWallpaperPath` / `getWallpaperUri` / `buildWallpaperFileName` / `deleteWallpaperFile`）。库里只存 `file_name`，绝对路径与 `file://` URI 现场推导（iOS 沙盒路径会变）；`width/height` 存原图像素尺寸，阅读页据此按屏宽等比换算展示高度。
- 仓储：[`wallpaperRepo.ts`](../src/db/wallpaperRepo.ts:13)：`listWallpapers`（`ORDER BY sort_order ASC, id ASC`）、[`insertWallpaper`](../src/db/wallpaperRepo.ts:36)（取当前最大排序值 +1，默认未启用）、`setWallpaperEnabled`、`deleteWallpaper`、`updateWallpaperSortOrders`（二维参数批量写排序值）。
- 导入：[`pickWallpaperImages`](../src/services/reader/wallpaper/wallpaperImporter.ts:31) 用 `@react-native-documents/picker` 的 `types.images` + `allowMultiSelection`，取消返回 `null`；[`pickAndImportWallpapers`](../src/services/reader/wallpaper/wallpaperImporter.ts:130) 串行 `keepLocalCopy` → `fs.cp` 到私有目录 → `Image.getSize` 取宽高 → 入库，单张失败清理产物并计入失败数；扩展名解析 [`resolveWallpaperExtension`](../src/services/reader/wallpaper/wallpaperImporter.ts:51)（文件名后缀优先 → MIME 推导，jpeg 归一 jpg → 回落 jpg）。不压缩图片、不新增原生依赖；缩略图用 `resizeMode="cover"` + `resizeMethod="resize"` 控制解码内存。
- 公共状态：[`wallpaperStore.ts`](../src/services/reader/wallpaper/wallpaperStore.ts:58) 模块单例（订阅 + 不可变快照，与 listenSettings 同风格）：`loadWallpapers` 幂等读库、[`addWallpapersFromPicker`](../src/services/reader/wallpaper/wallpaperStore.ts:85) 新记录追加到末尾且默认未启用、[`toggleWallpaper`](../src/services/reader/wallpaper/wallpaperStore.ts:102)、[`removeWallpaper`](../src/services/reader/wallpaper/wallpaperStore.ts:118)（先删库再删文件）、[`reorderWallpapers`](../src/services/reader/wallpaper/wallpaperStore.ts:136)（整表重排，写库成功后再更新快照）。共享 Hook：[`useWallpapers`](../src/hooks/useWallpapers.ts:21) 另返回 `enabledItems`（已启用子集，阅读页壁纸层用）与 `reorder`。
- 排布与顺序（纯函数）：[`wallpaperRules.ts`](../src/services/reader/wallpaper/wallpaperRules.ts:34) 的 `buildWallpaperStrip` 按屏宽等比换算每张壁纸展示高度并累加组合总高；[`applyReorder`](../src/services/reader/wallpaper/wallpaperRules.ts:57) 整表重排——按新 id 顺序排列并归一下标（排序值 = 下标），返回值数组顺序即展示顺序；新顺序与原列表 id 集合（数量 / 成员 / 重复）不一致时原样返回。
- 设置页：[`SettingsScreen`](../src/screens/SettingsScreen/index.tsx:34) 的 `SETTINGS_TABS` 新增「壁纸管理」（tab key 与路由参数类型 `SettingsTabKey` 在 [`navigation.types.ts`](../src/navigation/types/navigation.types.ts:12)，`Settings: { tab?: SettingsTabKey }`）→ [`WallpaperManagerTab`](../src/screens/SettingsScreen/modules/WallpaperManagerTab/index.tsx:28)：右上角「上传壁纸」、3 列方块缩略图 [`WallpaperTile`](../src/screens/SettingsScreen/modules/WallpaperManagerTab/WallpaperTile.tsx:40)（点击切换启用、已启用加内边框 + 右下角打钩、右上角删除按钮点击 `Alert` 二次确认删除）；长按拖动排序由 [`useWallpaperGridSort`](../src/screens/SettingsScreen/modules/WallpaperManagerTab/useWallpaperGridSort.ts:41) 提供——网格容器单个 `PanResponder`，长按 300ms 进入准备态并禁用外层 `ScrollView` 滚动，长按后首次移动才接管手势，按行列步长换算目标格并即时重排，松手回调整表新顺序落库；空态与加载态。
- 阅读设置弹窗：背景色行下方的「壁纸」行只剩齿轮入口（`SettingIcon`，`onOpenWallpaperManager` 跳 `Settings` 的 `wallpaper` tab）；壁纸的展示、启用、删除与拖动排序都在设置页壁纸管理 tab，弹窗 props 不再有 `wallpapers` / `onReorderWallpapers`。
- 阅读页展示：[`ReaderWallpaper`](../src/screens/ReaderScreen/modules/ReaderWallpaper/index.tsx:20) 挂在页面最底层（`pointerEvents="none"`）：多张壁纸竖向排列（宽 = 屏宽，高 = 屏宽 × 原图高 / 原图宽，[`buildWallpaperStrip`](../src/services/reader/wallpaper/wallpaperRules.ts:34)），组合可移动距离 = max(组合总高 − 视口高, 0)（组件内联）。位移由 `scrollY.interpolate([0, maxScroll] → [0, -limit], clamp)` 得到：正文滚动百分比即壁纸滚动百分比，正文触顶壁纸触顶、正文触底壁纸触底；组合不高于视口时固定不动。`maxScroll` 与滚动条同源（估算内容高 − 视口高），滚动过程不触发 re-render。
- 不变式：`wallpaperStore` 快照数组始终按 `sortOrder` 升序（即阅读页自上而下顺序），重排后排序值归一下标；写操作一律「写库成功后再更新快照」，失败只抛错、快照保持原状；快照未变化时返回同一引用；库里只存文件名；启用 / 删除只在设置页壁纸管理做；正文滚动百分比基于估算内容高（与滚动条一致），允许少量误差。
- 测试相关：[`wallpaperRules.test.ts`](../__tests__/wallpaperRules.test.ts)、[`wallpaperRepo.test.ts`](../__tests__/wallpaperRepo.test.ts)、[`wallpaperImporter.test.ts`](../__tests__/wallpaperImporter.test.ts)、[`wallpaperStore.test.ts`](../__tests__/wallpaperStore.test.ts)。

### 3.12 AI 精校（配置 / 接口调用 / 进度 / 结果导入书架）

- 接口文档：[`AI精校接口文档.md`](../docs/AI精校接口文档.md:1)（5 个 `novel/proofread*` 接口；客户端只调用，不改服务端）。
- 数据与配置：迁移 v13 新增 `proofread_settings`（单行：服务地址 / `clientId` / 选中模型）与 `proofread_models`（模型列表：请求地址 / KEY / 模型名称），读写映射在 [`proofreadRepo.ts`](../src/db/proofreadRepo.ts:1)。
- 公共状态 [`proofreadConfigStore.ts`](../src/services/proofread/proofreadConfigStore.ts:1)：模块单例 + 订阅 + 不可变快照（与 `listenSettings` / `wallpaperStore` 同风格）。`loadProofreadConfig` 幂等读库（并发共用同一 Promise、失败清任务可重试），`clientId` 为空或非法时生成一次并写回后固定不变；选中模型已不存在时归零；写操作一律「写库成功后再更新快照」。页面通过 [`useProofreadConfig`](../src/hooks/useProofreadConfig.ts:1) 接入，`appInit` 启动时预热。
- 接口封装 [`proofreadApi.ts`](../src/services/proofread/proofreadApi.ts:1)：`startProofread`（整本 UTF-8 纯文本请求体 + 三个 `X-AI-*` 头；`202 → { kind: 'started' }`、`409 → { kind: 'busy', job }`、其余抛 `ProofreadApiError` 并优先取服务端 `error` 文案）、`getProofreadStatus`（全局单任务无需 jobId，`idle` 归一为完整空快照）、`stopProofread`、`listProofreadFiles`、`downloadProofreadFileTo`（blob-util 落盘 `destPath.part` → `fs.mv` 重命名，失败清 `.part`，返回字节数）；网络不可达 / 超时统一为「无法连接 AI 精校服务」且 `status = 0`。
- 纯规则 [`proofreadRules.ts`](../src/services/proofread/proofreadRules.ts:1)（服务地址 / 请求地址规整与校验、模型草稿校验与规整、`clientId` 生成与校验）；阈值与文案集中在 [`proofread.constants.ts`](../src/services/proofread/proofread.constants.ts:1)（默认服务地址 `http://127.0.0.1:8999`、轮询 2.5s、连续失败上限 3、测试样本文本、新书后缀 `_AI精校版`）。
- 源书解码复用 [`readBookText`](../src/services/shelf/readBookText.ts:1)（本机精校与 AI 精校共用，编码识别与解析链路同口径）。
- 结果导入书架 [`proofreadImport.ts`](../src/services/proofread/proofreadImport.ts:1)：命名 `{原名去 .txt}_AI精校版.txt`，重名由 [`getTargetPath`](../src/services/shelf/booksDir.ts:21) 追加序号，下载失败清理目标半成品；只写文件不写数据库，由书架页重新扫描后出现。
- 设置页 tab：[`ProofreadSettingsTab`](../src/screens/SettingsScreen/modules/ProofreadSettingsTab/index.tsx:1)（服务地址保存、模型增删改 + 删除二次确认、底部「进入 AI 精校」），tab key `proofread` 在 [`navigation.types.ts`](../src/navigation/types/navigation.types.ts:12)。
- AI 精校页 [`AiProofreadScreen`](../src/screens/AiProofreadScreen/index.tsx:1)：四个区块由 `modules/` 提供 —— `ModelPicker`（单选模型 + 「测试」）、`BookPicker`（书架单选，路由带入的书预选）、`JobProgress`（状态 / 百分比进度条 / 块数 / 耗时 + 开始与停止）、`ResultFileList`（结果文件名、大小、剩余天数 + 「下载并导入书架」）。
  - 任务编排 [`useProofreadJob`](../src/screens/AiProofreadScreen/hooks/useProofreadJob.ts:1)：开始 = `readBookText` 整本解码 → `startProofread` → `setTimeout` 链按 2.5s 轮询（非 `setInterval`，避免请求重叠）；`done / cancelled / failed / idle` 一律收敛停轮询；网络失败保留上次进度、连续 3 次才停；`409` 直接用 `body.job` 展示进度；停止成功后清空本地进度，停止返回 `409` 同样清空。
  - 测试（方案 A）：`testModel` 用内置样本文本发起真实任务，拿到 `202` 立刻 `stopProofread` 中止并删任务目录，能拿到 `202` 即判定「精校服务 + 该模型」可调通；`409` 时不打断他人任务，只提示并同步进度。
  - 文件与书籍：[`useProofreadFiles`](../src/screens/AiProofreadScreen/hooks/useProofreadFiles.ts:1)（配置就绪自动拉列表、导入成功 / 失败用 `Alert`、`404` 自动刷新列表）、[`useProofreadBooks`](../src/screens/AiProofreadScreen/hooks/useProofreadBooks.ts:1)（扫 `listShelfBooks` 单选）。
- 入口：设置页「精校设置」tab 的「进入 AI 精校」按钮；书架条目的 [`BookMoreSheet`](../src/screens/ShelfScreen/modules/BookMoreSheet/index.tsx:16)「AI精校」→ [`ShelfScreen.handlePressAiProofread`](../src/screens/ShelfScreen/index.tsx:60) 跳 `AiProofread` 并带该书。
- 不变量：`clientId` 生成后固定不变（服务端按它索引结果）；AI 参数只在发起任务的三个 `X-AI-*` 请求头里出现，不进日志与提示文案，KEY 界面只显示「已设置 / 未设置」；`test` 不得中止他人的任务；轮询在卸载与状态收敛时停止。
- 测试相关：[`proofreadApi.test.ts`](../__tests__/proofreadApi.test.ts:1)、[`proofreadRules.test.ts`](../__tests__/proofreadRules.test.ts:1)、[`proofreadConfigStore.test.ts`](../__tests__/proofreadConfigStore.test.ts:1)、[`proofreadImport.test.ts`](../__tests__/proofreadImport.test.ts:1)。

## 4. 数据库与迁移

- 连接与迁移入口：[`getDb()`](../src/db/index.ts:23) 首次打开数据库时执行 [`migrate()`](../src/db/migrations.ts:238)；版本号保存在 `PRAGMA user_version`，当前 `SCHEMA_VERSION = 13`（连接时已开启 `PRAGMA foreign_keys = ON`，删书走外键级联）。
- 表结构总览：

| 表 | 引入版本 | 用途 | 主键 / 关键点 |
|---|---|---|---|
| `books` | v1 / v2 | 已解析书籍元信息与缓存校验 | `key`；`complete = 1` 才允许缓存命中 |
| `chapters` | v1 / v2 | 章节标题、字符偏移与派生正文字节区间 | `(book_key, idx)`；外键级联删除；`cache_start/cache_end` |
| `reading_progress` | v3 | 每本书唯一阅读进度 | `book_key`；章起点 + 章下标 + 句序号 |
| `bookmarks` | v4 | 句级书签及标题/摘要快照 | `(book_key, chapter_start, sentence_index)` |
| `reader_settings` | v5 / v6 | 全局阅读外观设置 | `id = 1` 单行；含字重列 |
| `listen_settings` | v7 ~ v11 | 全局听书设置与多引擎参数 | `id = 1` 单行；v11 含 `download_engine_id`；按真实列自愈补齐 |
| `audio_downloads` | v11 | 已下载完成的句子音频记录 | `(book_key, chapter_start, sentence_index)`；只存 `extension`；外键级联删书 |
| `wallpapers` | v12 | 阅读背景壁纸列表 | `id` 自增；只存 `file_name` 与像素宽高；`sort_order` 升序即展示顺序；`enabled = 1` 才展示 |
| `proofread_settings` | v13 | AI 精校配置（服务地址 / `client_id` / 选中模型） | `id = 1` 单行；`client_id` 首次生成后固定 |
| `proofread_models` | v13 | AI 模型列表（请求地址 / KEY / 模型名称） | `id` 自增；按 id 升序即展示顺序 |

- `listen_settings` 自愈：列定义集中在 [`LISTEN_SETTINGS_COLUMN_DDL`](../src/db/migrations.ts:114)，[`buildListenSettingsRepairStatements()`](../src/db/migrations.ts:160) 按现有列计算缺失 `ALTER`，[`repairListenSettings()`](../src/db/migrations.ts:175) 表缺失就建表、缺列就补列；v8 ~ v11 不再分别维护重复 DDL。列清单必须与 [`listenSettingsRepo.ts`](../src/db/listenSettingsRepo.ts:21) 的 `SETTINGS_COLUMNS` 保持一致。
- 迁移规则：旧版本的 `V1` ~ `V7` 语句已固定，不要回改；新增表或列时追加 `if (version < N)` 并自增 `SCHEMA_VERSION`；若涉及 `listen_settings` 的新增列，除追加版本外还要同步更新 `LISTEN_SETTINGS_COLUMN_DDL` 与仓储列，保证老设备自愈（v11 的 `download_engine_id` 即按此办理）。
- 所有设置表默认值由公共设置服务与 `appInit` 写入，仓储只做 SQL 读写与字段映射。

## 5. 跨模块约定与不变量

- 书籍身份：`bookKey` 由文件名去 `.txt` 生成；章节身份统一用 `ParsedChapterSpan.start`（章起点，全书唯一），不使用会随解析变化的章下标 `index`；句序号由 `layoutChapter` 确定性分句得到，阅读页与听书播放器共用同一套换算。
- 解析数据安全：只发布已落盘章节；派生正文只追加；先文件后数据库；`complete = 1` 是缓存命中必要条件；删书取消要同时清理数据库与派生正文。
- 异步竞态：听书用 `session` / `pauseToken` 作废旧循环与过期暂停/继续回调；`ttsClient` 用 `generation` / `pauseSeq` 作废过期朗读与恢复；设置页试听用 `previewSeq` 丢弃过期回调。
- 延迟落盘：[`useDebouncedSave`](../src/screens/ReaderScreen/hooks/useDebouncedSave.ts:27) 只保留最后一次值；使用方必须在卸载、换书、切后台时调用 `flush`，必要时调用 `cancel`（如进度换书）。
- 状态订阅：`bookParseStore`、`listenPlayer`、`listenSettings` 都是“模块单例 + 订阅 + 不可变快照”，页面通过 `useSyncExternalStore` 接入，快照未变化时必须返回同一引用。
- 播放器与 UI 解耦：播放位置和连播只在 `listenPlayer`；UI 只做“章对齐”高亮与视窗跟随；翻章不影响播放。自动跟随滚动期间通过跟随锁阻止写入阅读进度，只有用户手动拖动才更新进度。
- 错误处理：TTS 的 `cancelled` 必须静默；其余错误由上层提示。service 层不依赖 `Alert`，错误通过订阅或 reject 交给 UI；`missing` 表示音频播放缺已下载文件，UI 提供「去下载」。
- 音频下载：文件名只在 `audioPaths` 生成，数据库只存 `extension`；下载完成顺序固定为「写 `.part` → 重命名 → 写库」，失败与取消只清 `.part`；队列瞬时状态只在内存，页面按 `snapshot.revision` 刷新已下载记录；试听与「音频播放」引擎共用 `ttsPlayerNative`；播放缓存目录由引擎配置派生并在启动时清空。
- 配色：主题绿统一取 [`BRAND_COLORS`](../src/theme/colors.ts:12)（Tailwind Emerald 色阶：`PRIMARY #10B981` 填充、`PRIMARY_TEXT #059669` 白底文字与图标、`SOFT_BG #ECFDF5` 选中浅底、`BORDER #A7F3D0` 选中描边、`COVER_BG #D1FAE5` 封面占位底）；中性灰、危险红、阅读高亮与深色底栏不属于主题色。改主题色只改 `theme/colors.ts`。
- 阅读壁纸：`wallpapers` 只存 `file_name` 与像素宽高，路径由 `wallpaperPaths` 推导（整个壁纸服务归档在 `services/reader/wallpaper/`：壁纸是阅读外观资源，设置页只是管理入口）；`wallpaperStore` 快照数组始终按 `sortOrder` 升序，重排后排序值归一下标；排序值只由「新增追加到末尾」与 `applyReorder`（设置页网格长按拖动，整表重排）改动；写操作一律「写库成功后再更新快照」；启用 / 删除只在设置页壁纸管理做；快照未变化时必须返回同一引用。
- AI 精校：配置只有 `proofreadConfigStore` 一份，写操作「写库成功后再更新快照」；`clientId` 首次生成后固定不变（换掉就查不到服务端历史结果）；AI 参数只出现在发起任务的 `X-AI-*` 请求头里，不进日志与提示；5 个接口的调用与错误归一全部在 `proofreadApi`；任务进度只在页面内存（`useProofreadJob`）；结果导入固定「先写 `.part` → 重命名 → 由书架页重新扫描」，不写数据库；服务端为全局单任务，`409` 必须展示返回的 `job` 进度而不是报错。

## 6. 按任务修改的落点

### 新增一个 TTS 引擎

1. 在 `src/services/reader/tts/engines/` 新建 `<engine>Engine.ts`，实现 `TtsEngine`；若是在线音频，直接复用 [`createLocalAudioEngine()`](../src/services/reader/tts/engines/localAudioEngine.ts:167)，只提供 `cacheDir / extension / serviceName / buildCacheKey / buildRequest` 并导出常量配置对象（供下载队列复用）。
2. 在 [`engines/index.ts`](../src/services/reader/tts/engines/index.ts:14) 注册新引擎；在 [`tts.types.ts`](../src/types/tts.types.ts:13) 扩展 `TtsEngineId`（如需支持下载，再加到 `AudioSourceEngineId` / `AUDIO_SOURCE_ENGINE_IDS` 与 `getAudioSourceConfig`）。
3. 补设置字段：`ListenSettings` 类型 → `listenSettings.constants.ts` 默认值与范围 → `listenSettings.ts` 规整/取值工具 → `listenSettingsRepo.ts` 的列与映射 → `migrations.ts` 的 `LISTEN_SETTINGS_COLUMN_DDL`。
4. 设置页：在 [`ListenSettingsTab/index.tsx`](../src/screens/SettingsScreen/modules/ListenSettingsTab/index.tsx:31) 增加引擎选项与表单分支；在 `ListenSettingsTab/<engine>/` 新建表单；共享 `common/useVoiceList.ts`、`settings/ttsVoiceParsers.ts`、`settings/ttsVoiceCache.ts` 与 `modules/*`。
5. 补引擎单测、设置规整/迁移测试，并更新本索引。

### 新增听书设置字段

- 类型：[`ListenSettings`](../src/types/tts.types.ts:16)。
- 默认值与范围：[`listenSettings.constants.ts`](../src/services/common/listenSettings.constants.ts:42)；语气相关放 `emotionTtsSettings.ts`。
- 规整/更新：[`listenSettings.ts`](../src/services/common/listenSettings.ts:191) 与对应 clamp 函数。
- 持久化：[`listenSettingsRepo.ts`](../src/db/listenSettingsRepo.ts:21) 的 `SETTINGS_COLUMNS`、占位符、UPSERT、`settingsValues`、读取映射。
- 迁移：[`migrations.ts`](../src/db/migrations.ts:114) 的 `LISTEN_SETTINGS_COLUMN_DDL`。
- UI：对应引擎表单与 `ListenSettingsTab/styles.ts`。
- 测试：`listenSettings.test.ts`、`emotionTtsEngine.test.ts`（若影响请求）。

### 新增阅读外观设置字段

- 类型：[`ReaderSettings`](../src/types/reader.types.ts:28)。
- 默认值和范围：[`readerStyle.constants.ts`](../src/services/reader/readerStyle.constants.ts:17)。
- 计算：[`readerStyle.ts`](../src/services/reader/readerStyle.ts:56) 与 [`getReaderScrimColor`](../src/services/reader/readerStyle.ts:71)。
- 持久化：[`readerSettingsRepo.ts`](../src/db/readerSettingsRepo.ts:39)。
- 迁移：在 [`migrations.ts`](../src/db/migrations.ts:238) 追加新版本脚本并自增 `SCHEMA_VERSION`。
- UI：[`ReaderSettingsSheet`](../src/screens/ReaderScreen/modules/ReaderSettingsSheet/index.tsx:136)，数值项优先复用 `StepperRow`。
- 测试：`readerStyle.test.ts`、`readerSettingsRepo.test.ts`。

### 修改壁纸与阅读背景展示

- 壁纸数据与文件：仓储 [`wallpaperRepo.ts`](../src/db/wallpaperRepo.ts:13)、路径与 URI [`wallpaperPaths.ts`](../src/services/reader/wallpaper/wallpaperPaths.ts:12)、导入 [`wallpaperImporter.ts`](../src/services/reader/wallpaper/wallpaperImporter.ts:31)、公共状态 [`wallpaperStore.ts`](../src/services/reader/wallpaper/wallpaperStore.ts:58) 与 [`useWallpapers`](../src/hooks/useWallpapers.ts:21)。
- 排布与顺序规则：改 [`wallpaperRules.ts`](../src/services/reader/wallpaper/wallpaperRules.ts:34)（`buildWallpaperStrip` 尺寸换算、`applyReorder` 整表重排与下标归一），同步回归 `wallpaperRules.test.ts`、`wallpaperStore.test.ts`。
- 设置页：壁纸管理 tab 在 [`WallpaperManagerTab`](../src/screens/SettingsScreen/modules/WallpaperManagerTab/index.tsx:28)；单格展示在 [`WallpaperTile`](../src/screens/SettingsScreen/modules/WallpaperManagerTab/WallpaperTile.tsx:40)，长按拖动排序在 [`useWallpaperGridSort`](../src/screens/SettingsScreen/modules/WallpaperManagerTab/useWallpaperGridSort.ts:41)；tab 清单在 [`SettingsScreen`](../src/screens/SettingsScreen/index.tsx:27) 的 `SETTINGS_TABS`，tab key 与 `Settings` 路由参数在 [`navigation.types.ts`](../src/navigation/types/navigation.types.ts:12) 的 `SettingsTabKey`。
- 阅读设置弹窗：壁纸行只保留齿轮入口（[`ReaderSettingsSheet/index.tsx`](../src/screens/ReaderScreen/modules/ReaderSettingsSheet/index.tsx:180) 的壁纸行与 [`styles.ts`](../src/screens/ReaderScreen/modules/ReaderSettingsSheet/styles.ts:150) 的 `wallpaperEntry`），不再有壁纸方块与排序逻辑。
- 阅读页展示：分层入口在 [`ReaderScreen`](../src/screens/ReaderScreen/index.tsx:91)，壁纸层与滚动映射在 [`ReaderWallpaper`](../src/screens/ReaderScreen/modules/ReaderWallpaper/index.tsx:20) + [`wallpaperRules.ts`](../src/services/reader/wallpaper/wallpaperRules.ts:34)，色罩在 [`getReaderScrimColor`](../src/services/reader/readerStyle.ts:71)。
- 数据库：`wallpapers` 表在 [`migrations.ts`](../src/db/migrations.ts:133) 的 `V12_STATEMENTS`；新增表或列时自增 `SCHEMA_VERSION` 并追加 `if (version < N)`。
- 测试：`wallpaperRules.test.ts`、`wallpaperRepo.test.ts`、`wallpaperImporter.test.ts`、`wallpaperStore.test.ts`、`readerStyle.test.ts`。

### 修改主题配色（绿白主题）

- 主题色唯一来源：[`src/theme/colors.ts`](../src/theme/colors.ts:12) 的 `BRAND_COLORS`；改主题色只改这里，不要在各页面写死绿色十六进制值。
- 使用点：设置页 tab（[`SettingsScreen/styles.ts`](../src/screens/SettingsScreen/styles.ts:57)）、听书设置 tab（[`ListenSettingsTab/styles.ts`](../src/screens/SettingsScreen/modules/ListenSettingsTab/styles.ts:51)）、阅读设置弹窗与听书弹层（[`ReaderSettingsSheet/styles.ts`](../src/screens/ReaderScreen/modules/ReaderSettingsSheet/styles.ts:45)、[`ReaderListenSheet/styles.ts`](../src/screens/ReaderScreen/modules/ReaderListenSheet/styles.ts:71)）、书架导入按钮与条目（[`ShelfScreen/styles.ts`](../src/screens/ShelfScreen/styles.ts:11)、[`ShelfBookRow/styles.ts`](../src/screens/ShelfScreen/modules/ShelfBookRow/styles.ts:20)）、音频管理页（[`AudioManagerScreen/styles.ts`](../src/screens/AudioManagerScreen/styles.ts:11) 顶部 `PAGE_COLORS` 做语义映射）。
- 不属于主题色：中性灰阶、危险红、阅读高亮与深色底栏；阅读背景预设色板在 [`readerStyle.constants.ts`](../src/services/reader/readerStyle.constants.ts:28)（含绿色 `#ECFDF5`）。

### 新增页面功能或纯函数

- 页面专属 Hook 放 `src/screens/<页面>/hooks/`；页面专属组件放 `modules/<组件>/index.tsx` + `styles.ts`；页面专属类型放 `types/<业务>.types.ts`。
- 纯逻辑放 `src/services/<场景>/`；只服务阅读页放 `reader/`，只服务书架放 `shelf/`，只服务设置放 `settings/`，多场景共用放 `common/`。
- 只在页面内使用的私有助手不要单独建文件；跨页面共用组件放 `src/components/`，跨页面共用 Hook 放 `src/hooks/`。
- 新增数据库字段或表：在 `src/db/migrations.ts` 追加迁移，不改旧迁移；同步更新仓储与测试。

### 修改本机精校规则

- 规则与阈值：`src/services/shelf/polish/` 下的 `normalizeText` / `normalizeWidth` / `repairHeadings` / `joinSentenceLines` / `repairParagraphs` / `generateChapters`，阈值与标题正则改 [`polish.constants.ts`](../src/services/shelf/polish/polish.constants.ts:1)。
- 规则实现形态：每条规则 = 行处理器工厂 `createXxxProcessor()` + 同步入口；改规则只改「逐行处理」，不要为分片另写一套，否则同步与分片结果会不一致。
- 统计字段（`repairedHeadings` / `joinedLines` / `splitParagraphs` / `normalizedWidths`）定义在 [`polish.types.ts`](../src/services/shelf/polish/types/polish.types.ts:48)，由各规则返回、在 [`polishText`](../src/services/shelf/polish/polishText.ts:43) 汇总；运行钩子与处理器类型在同文件 [`PolishRunHooks`](../src/services/shelf/polish/types/polish.types.ts:11) / [`LineProcessor`](../src/services/shelf/polish/types/polish.types.ts:42)。
- 性能底线：单次同步片段不超过 [`POLISH_SLICE_CHARS`](../src/services/shelf/polish/sliceRunner.ts:17) / [`POLISH_SLICE_LINES`](../src/services/shelf/polish/sliceRunner.ts:20)，禁止大数组 `shift/unshift`、长串反复 `+=`、每行重建正则；回归用例见 `textPolish.test.ts` 的「大文本线性耗时」。
- 标题规则必须与解析器 [`chapterIndexBuilder.ts`](../src/services/common/parse/chapterIndexBuilder.ts:16) 同口径；改标题正则后回归 `textPolish.test.ts` 与 `bookParser.test.ts`。
- IO 与命名在 [`bookPolisher.ts`](../src/services/shelf/bookPolisher.ts:102)（只写新文件，写入按 256KB 分块并检查取消），源书解码在 [`readBookText.ts`](../src/services/shelf/readBookText.ts:1)（AI 精校共用），页面编排在 [`useBookPolish`](../src/screens/ShelfScreen/hooks/useBookPolish.ts:20)（进度 + 取消），入口在 `BookMoreSheet` / `ShelfScreen`。

### 修改 AI 精校（配置 / 接口 / 页面 / 导入）

- 协议与错误归一：改 [`proofreadApi.ts`](../src/services/proofread/proofreadApi.ts:1)（5 个接口、`202 / 409` 分支、下载 `.part → mv`）；改协议前先读 [`AI精校接口文档.md`](../docs/AI精校接口文档.md:1)。
- 常量与校验：默认服务地址、轮询间隔、连续失败上限、测试样本文本与 `_AI精校版` 后缀在 [`proofread.constants.ts`](../src/services/proofread/proofread.constants.ts:1)；地址 / 草稿校验与 `clientId` 生成在 [`proofreadRules.ts`](../src/services/proofread/proofreadRules.ts:1)。
- 配置持久化：`proofread_settings` / `proofread_models` 列见 [`migrations.ts`](../src/db/migrations.ts:145) 的 `V13_STATEMENTS`，读写映射在 [`proofreadRepo.ts`](../src/db/proofreadRepo.ts:1)；改列需自增 `SCHEMA_VERSION` 并追加 `if (version < N)`。
- 配置状态与联动：改 [`proofreadConfigStore.ts`](../src/services/proofread/proofreadConfigStore.ts:1)（加载、`clientId` 固定语义、选中项失效归零、写库失败不改快照）。
- 结果导入：改 [`proofreadImport.ts`](../src/services/proofread/proofreadImport.ts:1)（命名与重名避让、失败清理）；改 [`readBookText.ts`](../src/services/shelf/readBookText.ts:1) 会同时影响本机精校，需回归 `bookPolisher.test.ts`。
- 页面：任务与轮询在 [`useProofreadJob`](../src/screens/AiProofreadScreen/hooks/useProofreadJob.ts:1)，文件列表与导入在 [`useProofreadFiles`](../src/screens/AiProofreadScreen/hooks/useProofreadFiles.ts:1)，书单在 [`useProofreadBooks`](../src/screens/AiProofreadScreen/hooks/useProofreadBooks.ts:1)，展示组件在 `AiProofreadScreen/modules/`；配置表单在 [`ProofreadSettingsTab`](../src/screens/SettingsScreen/modules/ProofreadSettingsTab/index.tsx:1)；入口在 [`BookMoreSheet`](../src/screens/ShelfScreen/modules/BookMoreSheet/index.tsx:16) 与 [`SettingsScreen`](../src/screens/SettingsScreen/index.tsx:27) 的 `SETTINGS_TABS`。
- 路由：`AiProofread` 与 `SettingsTabKey` 的 `proofread` 在 [`navigation.types.ts`](../src/navigation/types/navigation.types.ts:12)，页面注册在 [`App.tsx`](../App.tsx:48)。
- 测试：`proofreadApi.test.ts`、`proofreadRules.test.ts`、`proofreadConfigStore.test.ts`、`proofreadImport.test.ts`。

### 修改音频下载、音频库或音频播放

- 下载协议或错误归一：改 [`audioFetch.ts`](../src/services/reader/tts/audioFetch.ts)（播放缓存与下载队列共用）；引擎参数换算改 `cloneTtsEngine.ts` / `emotionTtsEngine.ts` 导出的配置对象。
- 下载行为与状态机：改 [`audioDownloadQueue.ts`](../src/services/audio/audioDownloadQueue.ts)；注意 `attempt`（作废在途尝试）与 `revision`（刷新已下载列表）两处约定。
- 文件命名或目录：改 [`audioPaths.ts`](../src/services/audio/audioPaths.ts)，同时核对 `audio_downloads.extension` 与 `audioFileEngine` / `audioLibrary` / `audioDownloadQueue` 的路径拼装。
- 删除 / 统计 / 试听：改 [`audioLibrary.ts`](../src/services/audio/audioLibrary.ts)；删书联动在 [`bookRemover.ts`](../src/services/shelf/bookRemover.ts)。
- 播放引擎与缺文件提示：改 [`audioFileEngine.ts`](../src/services/reader/tts/engines/audioFileEngine.ts)、[`ttsClient.speakText`](../src/services/reader/tts/ttsClient.ts) 的上下文透传、[`listenPlayer.failListen`](../src/services/reader/listen/listenPlayer.ts) 的错误码透传与 [`useListenMode`](../src/screens/ReaderScreen/hooks/useListenMode.ts) 的「去下载」弹窗。
- 下载引擎选择：`downloadEngineId` 贯穿 `tts.types.ts` → `listenSettings.constants.ts` → `listenSettings.ts` → `listenSettingsRepo.ts` → `migrations.ts`（`LISTEN_SETTINGS_COLUMN_DDL`）。
- 页面：音频管理页在 [`AudioManagerScreen`](../src/screens/AudioManagerScreen/index.tsx)，缓存管理 tab 在 [`CacheManagerTab`](../src/screens/SettingsScreen/modules/CacheManagerTab/index.tsx)。
- 音频管理页图标与配色：图标改 [`ActionIcon`](../src/components/ActionIcon/index.tsx) 与 `src/assets/icons/*.svg`（文件名用英文语义名且不写死 `fill`）；配色改 [`styles.ts`](../src/screens/AudioManagerScreen/styles.ts) 顶部 `PAGE_COLORS`；勾选框改 [`Checkbox`](../src/screens/AudioManagerScreen/modules/Checkbox.tsx)。
- 设计说明见 [`音频下载与播放设计.md`](./音频下载与播放设计.md:1)。

### 修改解析、排版或听书流程

- 解析链：`bookFileParser.ts`（流式调度）→ `encodingDetector.ts` / `textDecoder.ts` / `chapterIndexBuilder.ts` → `bookParseStore.ts`（落盘顺序与状态）→ `parsedBookRepo.ts`。修改时保持 3.2 的不变量。
- 排版与定位：`chapterLayout.ts` 是确定性纯函数，修改分句规则会同时影响阅读页高亮、语音句序号、进度与书签，必须回归 `chapterLayout`、`readingAnchor`、`listenPlayer` 测试。
- 听书：播放编排在 `listenPlayer.ts`，预取在 `listenPrefetch.ts`，TTS 在 `ttsClient.ts` + `engines/`；不要把播放状态迁入 React 组件或页面。

## 7. 测试索引

- 应用入口：[`App.test.tsx`](../__tests__/App.test.tsx)。
- 书架与解析：[`bookParser.test.ts`](../__tests__/bookParser.test.ts)、[`bookParseStore.test.ts`](../__tests__/bookParseStore.test.ts)、[`parsedBookRepo.test.ts`](../__tests__/parsedBookRepo.test.ts)、[`bookRemover.test.ts`](../__tests__/bookRemover.test.ts)、[`textPolish.test.ts`](../__tests__/textPolish.test.ts:1)、[`bookPolisher.test.ts`](../__tests__/bookPolisher.test.ts:1)。
- 阅读与定位：[`chapterLayout.test.ts`](../__tests__/chapterLayout.test.ts)、[`chapterReader.test.ts`](../__tests__/chapterReader.test.ts)、[`readingAnchor.test.ts`](../__tests__/readingAnchor.test.ts)、[`readerScrollMetrics.test.ts`](../__tests__/readerScrollMetrics.test.ts)、[`readerStyle.test.ts`](../__tests__/readerStyle.test.ts)、[`readerSettingsRepo.test.ts`](../__tests__/readerSettingsRepo.test.ts)、[`readingProgressRepo.test.ts`](../__tests__/readingProgressRepo.test.ts)。
- 书签：[`bookmarkRepo.test.ts`](../__tests__/bookmarkRepo.test.ts)、[`bookmarkText.test.ts`](../__tests__/bookmarkText.test.ts)。
- 听书与 TTS：[`listenPlayer.test.ts`](../__tests__/listenPlayer.test.ts)、[`listenSettings.test.ts`](../__tests__/listenSettings.test.ts)、[`ttsClient.test.ts`](../__tests__/ttsClient.test.ts)、[`cloneTtsEngine.test.ts`](../__tests__/cloneTtsEngine.test.ts)、[`emotionTtsEngine.test.ts`](../__tests__/emotionTtsEngine.test.ts)、[`ttsVoiceCache.test.ts`](../__tests__/ttsVoiceCache.test.ts)、[`audioFetch.test.ts`](../__tests__/audioFetch.test.ts)、[`ttsPlayerNative.test.ts`](../__tests__/ttsPlayerNative.test.ts)。
- 音频下载与播放：[`audioPaths.test.ts`](../__tests__/audioPaths.test.ts)、[`audioFileEngine.test.ts`](../__tests__/audioFileEngine.test.ts)、[`audioDownloadRepo.test.ts`](../__tests__/audioDownloadRepo.test.ts)、[`audioDownloadQueue.test.ts`](../__tests__/audioDownloadQueue.test.ts)。
- 阅读壁纸：[`wallpaperRules.test.ts`](../__tests__/wallpaperRules.test.ts)、[`wallpaperRepo.test.ts`](../__tests__/wallpaperRepo.test.ts)、[`wallpaperImporter.test.ts`](../__tests__/wallpaperImporter.test.ts)、[`wallpaperStore.test.ts`](../__tests__/wallpaperStore.test.ts)。

Jest 的模块桩在 `__mocks__/` 与 `jest.setup.js`；涉及 TTS/设置/解析的测试大量使用 `jest.mock` 指向服务模块，改导出签名时先检查对应测试的 mock 工厂。

## 8. 文档入口与已明确未实现项

- 外部接口文档：`docs/` 下有 [`小说TTS接口文档.md`](../docs/小说TTS接口文档.md:1)、[`语气TTS接口文档.md`](../docs/语气TTS接口文档.md:1)、[`indextts语音服务接口.md`](../docs/indextts语音服务接口.md:1)、[`AI精校接口文档.md`](../docs/AI精校接口文档.md:1)（整本精校 5 个 `novel/proofread*` 接口，源文见 [`API.md`](../docs/API.md:321)）；改协议前先读对应文档。
- 功能设计：[`音频下载与播放设计.md`](./音频下载与播放设计.md:1) 记录音频下载 / 音频库 / 音频播放的设计与取舍。
- 历史资料：[`上一版阅读器设计参考文档`](../上一版阅读器设计参考文档/V2功能文档.md:1) 仅作追溯，不要据此假设当前实现；与代码不一致时以代码和本索引为准。
- 当前明确未实现或仅占位：
  - 阅读页：点句选中 V09。
  - 书架：导入进度与取消（V04 后半）；本机精校已实现（V31，分片异步）；AI 精校已实现（见 3.12）；阅读页原「精校」示例入口已随底部操作栏改版移除。
  - 听书：音频焦点、长句切块、后台前台服务、跨启动的播放进度持久化；听书位置不写入阅读进度。
  - 音频下载：断点续传、导出/分享、下载并发调节、`chapterStart` 失效后的自动清理。
  - 平台：iOS 端 TTS 与本地音频播放原生模块未实现。
- 文档维护：新增、移动、删除文件或改变功能行为时，同步更新本索引与 [`README.md`](../README.md:1)；本索引优先保持“结构 + 功能点 + 实现方式 + 入口链接”的精简形式，不复制代码细节。
