This is a new [**React Native**](https://reactnative.dev) project, bootstrapped using [`@react-native-community/cli`](https://github.com/react-native-community/cli).

## 目录结构

```
AiReaderRN/
├── App.tsx                     # 应用入口，挂载导航
├── index.js                    # RN 注册入口
├── __tests__/                  # Jest 单元测试
├── android/                    # Android 原生工程
├── ios/                        # iOS 原生工程
├── dev_docs/                   # 开发流程与功能规格文档（仅参考）
├── plans/                      # 实现方案文档
├── .roo/rules/                 # 项目编码规则
└── src/
    ├── db/                     # SQLite 仓库层（书签、解析结果、阅读进度、外观设置）
    │   └── types/              # 数据库读写类型
    │       └── parsedBook.types.ts
    ├── hooks/                  # 跨页面共用的 Hook
    │   └── useBookParseState.ts
    ├── navigation/
    │   └── types/
    │       └── navigation.types.ts   # 路由参数表
    ├── screens/                # 页面（每页含 hooks/、types/ 与 modules/）
    │   ├── ShelfScreen/        # 书架页
    │   │   ├── index.tsx
    │   │   ├── styles.ts
    │   │   ├── hooks/          # 页面专属 Hook
    │   │   │   └── useShelfBooks.ts
    │   │   ├── types/          # 页面业务类型
    │   │   │   └── shelfBooks.types.ts
    │   │   └── modules/        # 页面内部组件
    │   │       ├── BookMoreSheet/
    │   │       └── ShelfBookRow/
    │   └── ReaderScreen/       # 阅读页
    │       ├── index.tsx
    │       ├── styles.ts
    │       ├── hooks/          # 页面专属 Hook
    │       │   ├── useBodyScroll.ts
    │       │   ├── useBodyTapGesture.ts
    │       │   ├── useBookmarks.ts
    │       │   ├── useChapterContent.ts
    │       │   ├── useListenMode.ts
    │       │   ├── useListenViewFollow.ts
    │       │   ├── useReaderChrome.ts
    │       │   ├── useReaderNavigation.ts
    │       │   ├── useReaderScrollbar.ts
    │       │   ├── useReaderSettings.ts
    │       │   ├── useReadingProgress.ts
    │       │   ├── useReadingRestore.ts
    │       │   └── useSlideVisibility.ts
    │       ├── types/          # 页面业务类型（按业务拆分）
    │       │   ├── bodyList.types.ts
    │       │   ├── bodyScroll.types.ts
    │       │   ├── bodyTapGesture.types.ts
    │       │   ├── bookmarks.types.ts
    │       │   ├── catalog.types.ts
    │       │   ├── chapterContent.types.ts
    │       │   ├── chrome.types.ts
    │       │   ├── listen.types.ts
    │       │   ├── listenFollow.types.ts
    │       │   ├── paragraph.types.ts
    │       │   ├── readerActions.types.ts
    │       │   ├── readerBody.types.ts
    │       │   ├── readerNavigation.types.ts
    │       │   ├── readerSettings.types.ts
    │       │   ├── readingProgress.types.ts
    │       │   ├── readingRestore.types.ts
    │       │   └── scrollbar.types.ts
    │       └── modules/        # 页面内部组件（操作栏、抽屉、页眉页脚等）
    │           ├── ReaderActionBar/
    │           ├── ReaderBody/
    │           ├── ReaderDrawer/     # index.tsx 抽屉骨架 + CatalogTab / BookmarksTab 子视图
    │           ├── ReaderFooter/
    │           ├── ReaderHeader/
    │           ├── ReaderHint/
    │           ├── ReaderListenButton/
    │           ├── ReaderListenSheet/
    │           ├── ReaderParagraph/
    │           └── ReaderSettingsSheet/
    ├── services/               # 纯 JS 业务逻辑，按场景归类
    │   ├── common/             # 多场景共用（书键、解析状态、文本解析）
    │   │   └── parse/
    │   │       └── types/
    │   │           └── parse.types.ts   # 流式解析 API 类型
    │   ├── reader/             # 阅读页（分章、排版、锚点、书签、外观、listen/、tts/）
    │   └── shelf/              # 书架（扫描、导入、删除、文件工具）
    └── types/                  # 公共类型（跨业务共用）
        ├── book.types.ts
        ├── bookmark.types.ts
        ├── parse.types.ts
        └── reader.types.ts
```

### 目录划分约定

- `src/screens/<页面>/hooks/`：只服务单个页面的 Hook 放在页面内，避免顶层 `hooks` 膨胀。
- `src/hooks/`：仅存放被两个及以上页面共用的 Hook（如 `useBookParseState`）。
- `src/services/<场景>/`：不依赖 React 组件的纯函数按使用场景归类；跨场景共用的放 `common/`。
- `src/screens/<页面>/modules/`：页面内部组件各自独立目录，组件与样式文件成对出现；模块内部私有子组件可作同目录文件并复用本模块样式（如 `ReaderDrawer/CatalogTab.tsx`）。
- `src/types/*.types.ts`：仅被两个及以上业务使用的类型才放最外层公共 `types`。
- `src/screens/<页面>/types/`：页面专属类型放页面内，并按业务拆分（如 `bookmarks.types.ts`），不按 hooks / components 分层。
- `src/db/types/`、`src/services/<场景>/types/`：仅服务该业务内部的类型放业务目录下。
- 类型文件统一使用 `.types.ts` 后缀；单文件私有的类型（如 `Utf8Check`）不强制外提。

# Getting Started

> **Note**: Make sure you have completed the [Set Up Your Environment](https://reactnative.dev/docs/set-up-your-environment) guide before proceeding.

## Step 1: Start Metro

First, you will need to run **Metro**, the JavaScript build tool for React Native.

To start the Metro dev server, run the following command from the root of your React Native project:

```sh
# Using npm
npm start

# OR using Yarn
yarn start
```

## Step 2: Build and run your app

With Metro running, open a new terminal window/pane from the root of your React Native project, and use one of the following commands to build and run your Android or iOS app:

### Android

```sh
# Using npm
npm run android

# OR using Yarn
yarn android
```

### iOS

For iOS, remember to install CocoaPods dependencies (this only needs to be run on first clone or after updating native deps).

The first time you create a new project, run the Ruby bundler to install CocoaPods itself:

```sh
bundle install
```

Then, and every time you update your native dependencies, run:

```sh
bundle exec pod install
```

For more information, please visit [CocoaPods Getting Started guide](https://guides.cocoapods.org/using/getting-started.html).

```sh
# Using npm
npm run ios

# OR using Yarn
yarn ios
```

If everything is set up correctly, you should see your new app running in the Android Emulator, iOS Simulator, or your connected device.

This is one way to run your app — you can also build it directly from Android Studio or Xcode.

## Step 3: Modify your app

Now that you have successfully run the app, let's make changes!

Open `App.tsx` in your text editor of choice and make some changes. When you save, your app will automatically update and reflect these changes — this is powered by [Fast Refresh](https://reactnative.dev/docs/fast-refresh).

When you want to forcefully reload, for example to reset the state of your app, you can perform a full reload:

- **Android**: Press the <kbd>R</kbd> key twice or select **"Reload"** from the **Dev Menu**, accessed via <kbd>Ctrl</kbd> + <kbd>M</kbd> (Windows/Linux) or <kbd>Cmd ⌘</kbd> + <kbd>M</kbd> (macOS).
- **iOS**: Press <kbd>R</kbd> in iOS Simulator.

## Congratulations! :tada:

You've successfully run and modified your React Native App. :partying_face:

### Now what?

- If you want to add this new React Native code to an existing application, check out the [Integration guide](https://reactnative.dev/docs/integration-with-existing-apps).
- If you're curious to learn more about React Native, check out the [docs](https://reactnative.dev/docs/getting-started).

# Troubleshooting

If you're having issues getting the above steps to work, see the [Troubleshooting](https://reactnative.dev/docs/troubleshooting) page.

# Learn More

To learn more about React Native, take a look at the following resources:

- [React Native Website](https://reactnative.dev) - learn more about React Native.
- [Getting Started](https://reactnative.dev/docs/environment-setup) - an **overview** of React Native and how setup your environment.
- [Learn the Basics](https://reactnative.dev/docs/getting-started) - a **guided tour** of the React Native **basics**.
- [Blog](https://reactnative.dev/blog) - read the latest official React Native **Blog** posts.
- [`@facebook/react-native`](https://github.com/facebook/react-native) - the Open Source; GitHub **repository** for React Native.
