本项目是基于 [**React Native**](https://reactnative.dev) 的本地小说阅读与听书应用，使用 [`@react-native-community/cli`](https://github.com/react-native-community/cli) 初始化。

代码结构、功能实现与修改入口见 [`Project_docs/AI代码索引.md`](Project_docs/AI代码索引.md:1)。

## 目录结构

```
AiReaderRN/
├── App.tsx                     # 应用入口，挂载导航并触发启动初始化
├── index.js                    # RN 注册入口
├── __tests__/                  # Jest 单元测试
├── __mocks__/                  # Jest 模块桩（svg 导入占位）
├── android/                    # Android 原生工程
├── ios/                        # iOS 原生工程
├── Project_docs/               # AI 代码索引（现行实现导航与实现说明）
├── docs/                       # 外部语音服务接口文档
├── 上一版阅读器设计参考文档/    # 上一版阅读器设计参考（历史资料）
├── .roo/rules/                 # 项目编码规则
└── src/
    ├── assets/icons/           # svg 图标（英文语义名；不写死 fill，经 svg-transformer 作为组件导入）
    ├── components/             # 跨页面共用 UI 组件
    │   ├── ActionIcon/         # 音频管理页动作图标（play / pause / download / delete / expand / reload）
    │   ├── SettingIcon/        # 设置图标（settings.svg）
    │   └── TtsSpeedStepper/    # 听书语速步进控件
    ├── db/                     # SQLite 仓库层（书库、章节索引、进度、书签、设置、音频下载记录、壁纸）
    │   └── types/
    │       └── parsedBook.types.ts
    ├── hooks/                  # 跨页面共用的 Hook
    │   ├── useBookParseState.ts
    │   ├── useListenSettings.ts
    │   └── useWallpapers.ts    # 壁纸列表（设置页壁纸管理 / 阅读设置弹窗 / 阅读页共用）
    ├── navigation/
    │   └── types/
    │       └── navigation.types.ts   # 路由参数表
    ├── screens/                # 页面（每页含 hooks/、types/ 与 modules/）
    │   ├── ShelfScreen/        # 书架页
    │   │   ├── index.tsx
    │   │   ├── styles.ts
    │   │   ├── hooks/
    │   │   │   └── useShelfBooks.ts
    │   │   ├── types/
    │   │   │   └── shelfBooks.types.ts
    │   │   └── modules/
    │   │       ├── BookMoreSheet/
    │   │       └── ShelfBookRow/
    │   ├── ReaderScreen/       # 阅读页
    │   │   ├── index.tsx
    │   │   ├── styles.ts
    │   │   ├── hooks/          # 正文滚动、手势、书签、听书、恢复等页面专属 Hook
    │   │   ├── types/          # 页面业务类型（按业务拆分）
    │   │   └── modules/        # ReaderActionBar / ReaderBody / ReaderDrawer / ReaderFooter /
    │   │                       # ReaderHeader / ReaderHint / ReaderListenButton / ReaderListenSheet /
    │   │                       # ReaderParagraph / ReaderScrollbar / ReaderSettingsSheet / ReaderWallpaper
    │   ├── AudioManagerScreen/ # 音频管理页（下载引擎选择、队列控制、章节 / 句子下载管理）
    │   │   ├── index.tsx
    │   │   ├── styles.ts
    │   │   ├── hooks/          # useAudioManager
    │   │   ├── types/          # 页面操作集合与章节行属性
    │   │   └── modules/
    │   │       ├── AudioChapterItem.tsx   # 章节行与句子行组件
    │   │       └── Checkbox.tsx           # 勾选框（未选描边白底 / 已选主色底白勾）
    │   ├── AiProofreadScreen/  # AI 精校页（模型测试、选书、开始 / 停止与进度、结果下载导入书架）
    │   │   ├── index.tsx
    │   │   ├── styles.ts
    │   │   ├── hooks/          # useProofreadJob / useProofreadFiles / useProofreadBooks
    │   │   ├── types/          # Hook 返回值与提示结构
    │   │   └── modules/        # ModelPicker / BookPicker / JobProgress / ResultFileList
    │   └── SettingsScreen/     # 系统设置页
    │       ├── index.tsx
    │       ├── styles.ts
    │       └── modules/
    │           ├── ListenSettingsTab/   # 听书设置 tab
    │           │   ├── index.tsx        # 引擎选择与试听编排
    │           │   ├── styles.ts        # tab 内共享样式
    │           │   ├── common/          # 本模块共享 TS（useVoiceList）
    │           │   ├── modules/         # 本模块共享展示组件（音色选择、步进行、滑块行、试听按钮）
    │           │   ├── clonetts/        # CloneTTS 参数表单
    │           │   └── emotiontts/      # 语气 TTS 参数表单与展示常量
    │           ├── CacheManagerTab/     # 缓存管理 tab（按书占用、清空单本 / 全部、进入音频管理页）
    │           ├── WallpaperManagerTab/ # 壁纸管理 tab（上传、点击启用、长按删除，3 列方块缩略图）
    │           └── ProofreadSettingsTab/# 精校设置 tab（服务地址、模型增删改、进入 AI 精校）
    ├── theme/                  # 全局主题配色（绿白主题）
    │   └── colors.ts           # 品牌绿色 token：PRIMARY / PRIMARY_TEXT / SOFT_BG / BORDER / COVER_BG
    ├── services/               # 纯 JS 业务逻辑，按场景归类
    │   ├── audio/              # 音频下载（路径与文件名、下载队列、音频库 / 试听）
    │   ├── common/             # 多场景共用（书键、解析状态、听书设置及常量、语气 TTS 设置、启动初始化、流式解析）
    │   │   └── parse/          # 编码识别、解码、分章、派生正文与解析类型
    │   ├── reader/             # 阅读页（分章、排版、锚点、书签、外观及常量、wallpaper/ 壁纸（路径、排布与顺序、导入、状态）、listen/、tts/）
    │   ├── settings/           # 设置页（音色列表缓存与音色响应解析）
    │   ├── shelf/              # 书架（扫描、导入、删除、本机精校、源书整本解码、文件选择与工具）
    │   │   └── polish/         # 本机精校纯函数与分片调度（清理、全半角、标题修复、段落修复、自动分章）
    │   └── proofread/          # AI 精校（接口封装、配置状态、纯规则与常量、结果导入书架）
    └── types/                  # 公共类型（跨业务共用）
        ├── audio.types.ts
        ├── book.types.ts
        ├── bookmark.types.ts
        ├── cloneTts.types.ts
        ├── emotionTts.types.ts
        ├── parse.types.ts
        ├── reader.types.ts
        ├── tts.types.ts
        └── wallpaper.types.ts
```

### 目录划分约定

- `src/assets/icons/`：svg 图标资源统一放这里，文件名用英文语义名（`play` / `pause` / `download` / `delete` / `expand` / `reload` / `settings`），路径不写死 `fill` 与宽高，由包装组件透传 `fill` 换色；导入后由 `react-native-svg-transformer` 转成组件使用。
- `src/components/`：被两个及以上页面共用的展示组件（如 `SettingIcon`、`ActionIcon`、`TtsSpeedStepper`）。
- `src/theme/`：全局主题配色统一放这里，`colors.ts` 导出 `BRAND_COLORS`（Tailwind Emerald 绿白色阶：主色 `#10B981`、文字绿 `#059669`、浅底 `#ECFDF5`、描边 `#A7F3D0`）；页面样式引用 token，不写死主题色十六进制值。
- `src/screens/<页面>/hooks/`：只服务单个页面的 Hook 放在页面内，避免顶层 `hooks` 膨胀。
- `src/hooks/`：仅存放被两个及以上页面共用的 Hook（如 `useBookParseState`、`useListenSettings`、`useProofreadConfig`）。
- `src/services/<场景>/`：不依赖 React 组件的纯函数按使用场景归类；跨场景共用的放 `common/`。壁纸归 `reader/`（阅读外观资源，设置页只是管理入口）；AI 精校归 `proofread/`（设置页与 AI 精校页共用，含接口封装与配置状态）。
- `src/screens/<页面>/modules/`：页面内部组件各自独立目录，组件与样式文件成对出现；模块内部共享 TSX 组件放模块的 `modules/`，共享 TS 文件放模块的 `common/`（如 `ListenSettingsTab/modules/VoiceField.tsx`、`ListenSettingsTab/common/useVoiceList.ts`），私有子组件可作同目录文件并复用本模块样式（如 `ReaderDrawer/CatalogTab.tsx`）。
- `src/types/*.types.ts`：仅被两个及以上业务使用的类型才放最外层公共 `types`；按业务或引擎拆分（如 `cloneTts.types.ts`、`emotionTts.types.ts`）。
- `src/screens/<页面>/types/`：页面专属类型放页面内，并按业务拆分（如 `bookmarks.types.ts`、`readerChrome.types.ts`、`readerDrawer.types.ts`），不按 hooks / components 分层。
- `src/db/types/`、`src/services/<场景>/types/`：仅服务该业务内部的类型放业务目录下。
- 类型文件统一使用 `.types.ts` 后缀，常量文件统一使用 `.constants.ts` 后缀（如 `footer.constants.ts`、`readerStyle.constants.ts`）；单文件私有的类型与常量不强制外提。

## 快速开始

> **提示**：开始前请先完成 [环境搭建](https://reactnative.dev/docs/set-up-your-environment) 指南中的准备步骤。

### 步骤 1：启动 Metro

先运行 React Native 的 JavaScript 构建工具 **Metro**。在项目根目录执行：

```sh
# 使用 npm
npm start

# 或使用 Yarn
yarn start
```

### 步骤 2：构建并运行应用

Metro 运行后，在项目根目录新开一个终端窗口，选择以下任一命令构建并运行 Android 或 iOS 应用：

#### Android

```sh
# 使用 npm
npm run android

# 或使用 Yarn
yarn android
```

> **只在真机上运行**：不指定设备时，React Native CLI 会把 `adb devices` 中的设备逐个安装启动；如果那一刻一个可用设备都没有（例如无线调试尚未连上），它会改用 `emulator -list-avds` 的第一个 AVD 自动启动 Android 模拟器，于是应用「跑到模拟器上」。用 `--device` 显式指定序列号即可固定到真机：

```sh
adb devices                                  # 取输出第一列作为设备序列号
npm run android:device -- <设备序列号>
```

- 等价完整命令：`npx react-native run-android --appIdSuffix debug --device <设备序列号>`；想交互式挑选设备（列出模拟器与真机）：`npx react-native run-android --appIdSuffix debug --list-devices`。
- 序列号必须取**不含空格**的条目：CLI 按空格分词解析 `adb devices`，带 ` (2)` 的重复条目（`... (2)._adb-tls-connect._tcp`）会被丢弃，此时会报 `error No Android device or emulator connected.`，加引号也没用。
- 无线调试（Android 11+）的 mDNS 序列号形如 `adb-XXXXXXXX-xxxxxx._adb-tls-connect._tcp`，重名时会变成带 ` (2)` 的形态。此时改用手机「无线调试」页面显示的 `IP 地址和端口` 手动连接，得到无空格序列号：`adb connect <手机IP>:<端口>`，再在 `adb devices` 里取 `192.168.5.12:38881` 这类 `ip:端口` 作为 `--device` 的值；或关闭再打开手机无线调试开关后执行 `adb kill-server`、`adb start-server` 让条目恢复。日常调试建议用 USB 有线（序列号是稳定设备编号，如 `10AF7M1DB400518`）。
- 关掉被误启动的模拟器：`adb -s emulator-5554 emu kill`。

#### iOS

首次克隆项目或更新原生依赖后，需要先安装 CocoaPods 依赖。

第一次创建项目时，先运行 Ruby Bundler 安装 CocoaPods：

```sh
bundle install
```

之后每次更新原生依赖时执行：

```sh
bundle exec pod install
```

更多信息请参考 [CocoaPods 入门指南](https://guides.cocoapods.org/using/getting-started.html)。

```sh
# 使用 npm
npm run ios

# 或使用 Yarn
yarn ios
```

如果环境配置正确，应用会在 Android 模拟器、iOS 模拟器或已连接的真机上启动。

除命令行外，也可以直接在 Android Studio 或 Xcode 中构建运行。

### 步骤 3：修改应用

应用成功运行后，打开 `App.tsx` 修改代码。保存文件时，应用会自动刷新并反映改动，这由 [Fast Refresh](https://reactnative.dev/docs/fast-refresh) 提供支持。

需要强制重新加载时（例如重置应用状态），可以执行完整重载：

- **Android**：连按两次 <kbd>R</kbd>，或通过 <kbd>Ctrl</kbd> + <kbd>M</kbd>（Windows/Linux）、<kbd>Cmd ⌘</kbd> + <kbd>M</kbd>（macOS）打开 **Dev Menu** 并选择 **"Reload"**。
- **iOS**：在 iOS 模拟器中按 <kbd>R</kbd>。

### 下一步

- 需要把新的 React Native 代码集成到现有应用时，参考 [集成指南](https://reactnative.dev/docs/integration-with-existing-apps)。
- 想进一步了解 React Native，可查看 [官方文档](https://reactnative.dev/docs/getting-started)。

## 打包 release APK（个人安装）

仅产出**自用可安装 APK**，不发布应用市场；JS bundle 由 React Native Gradle 插件在 `assembleRelease` 时自动打入。

### 一次性准备：生成发布密钥

密钥与密码只存本地（`android/keystore.properties` 与 `*.keystore` 已在 `.gitignore` 排除，不入库）。建议另行备份 `android/app/release.keystore` 与密码，丢失后无法覆盖升级已装应用。

```cmd
keytool -genkeypair -v -storetype PKCS12 -keystore android\app\release.keystore -alias aireader -keyalg RSA -keysize 2048 -validity 10000 -storepass YOUR_PASSWORD -keypass YOUR_PASSWORD -dname "CN=AiReaderRN, O=Personal, C=CN"
```

`android/keystore.properties`（`storeFile` 相对 `android/app/` 解析；PKCS12 要求两个密码一致）：

```properties
storeFile=release.keystore
storePassword=YOUR_PASSWORD
keyAlias=aireader
keyPassword=YOUR_PASSWORD
```

> 若缺少 `android/keystore.properties`，[`build.gradle`](android/app/build.gradle:57) 中的 release 会回退 debug 签名：仍能打出 APK，但证书是调试证书。

### 执行打包

```sh
npm run build:apk
```

等价于 `cd android && gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a`：只打 arm64-v8a（近几年真机均为该架构），APK 更小、原生库编译更快；默认 `reactNativeArchitectures` 不改，`npm run android` 调试流程不受影响。需装 x86_64 模拟器时改用：

```sh
cd android && gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64
```

产物路径：`android/app/build/outputs/apk/release/app-release.apk`。

### 安装与升级

- 安装：手机打开「允许安装未知来源应用」后点击 APK，或执行 `adb install -r android\app\build\outputs\apk\release\app-release.apk`。
- 升级：沿用同一份 `release.keystore`，递增 [`build.gradle`](android/app/build.gradle:96) 中的 `versionCode`（`versionName` 同步修改），直接覆盖安装，应用数据保留。
- 与 debug 调试包共存：debug 版的 [`applicationIdSuffix ".debug"`](android/app/build.gradle:121) 使其包名为 `com.aireaderrn.debug`，release 版为 `com.aireaderrn`；两者包名不同，可同时安装在同一个手机上（`npm run android` 安装的是 debug 包，`npm run build:apk` 产出的是 release 包）。debug 版桌面显示名为 `AiReaderRN Debug`（`android/app/src/debug/res/values/strings.xml` 覆盖 `app_name`），便于区分两个图标。
- 数据隔离：Android 按包名划分应用数据目录，debug 与 release 的书架、设置、缓存等数据互不共享，删改其中一个不影响另一个。
- 首次切换提示：本次改动之前装过的 debug 版包名也是 `com.aireaderrn`（与 release 相同、debug 签名），与 release 版冲突会报 `INSTALL_FAILED_UPDATE_INCOMPATIBLE`，需先卸载旧 debug 版一次；之后 release 与 debug 长期共存、互不覆盖。

## 常见问题

按上述步骤操作遇到问题时，请查看 [问题排查](https://reactnative.dev/docs/troubleshooting) 页面。

## 更多资料

- [React Native 官网](https://reactnative.dev) - 了解 React Native 的更多信息。
- [环境搭建](https://reactnative.dev/docs/environment-setup) - 一次性完成 React Native 环境配置。
- [基础知识](https://reactnative.dev/docs/getting-started) - React Native 基础入门导览。
- [官方博客](https://reactnative.dev/blog) - 阅读最新的 React Native 官方博客文章。
- [`@facebook/react-native`](https://github.com/facebook/react-native) - React Native 开源 GitHub 仓库。
