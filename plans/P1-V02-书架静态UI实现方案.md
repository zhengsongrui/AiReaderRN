# P1 · V02 书架静态 UI 实现方案

> 依据：[`dev_docs/specs/P1/V02-书架静态UI.md`](../dev_docs/specs/P1/V02-书架静态UI.md)｜[`dev_docs/specs/00-公共规则.md`](../dev_docs/specs/00-公共规则.md)｜[`dev_docs/V2_UI设计.md`](../dev_docs/V2_UI设计.md)｜[`.roo/rules/code-rules.md`](../.roo/rules/code-rules.md)

## 一、目标

书架页**纯静态视觉成型**：空态引导、底部固定"导入"主按钮、条目卡片版式（封面占位块 / 书名 / 大小 / 右侧"···"），仅用静态演示项渲染以定型布局。无任何 JS 交互 / 状态 / 副作用。

## 二、现状核对（已完成）

- V01 结束态就绪：[`App.tsx`](../App.tsx) 为最小根装配（`SafeAreaProvider` + `StatusBar` + 渲染 [`ShelfScreen`](../src/screens/ShelfScreen/index.tsx:37)）；[`ShelfScreen/index.tsx`](../src/screens/ShelfScreen/index.tsx:1) 当前仅"标题 + 空书架引导占位"。
- 依赖：RN `0.87.1`（新架构）＋ React 19 ＋ TS；无导航库；`safe-area-context` 已装。
- V02 起点 = V01 结束态；V03（真实数据与导入）起点 = V02 结束态。

## 三、范围界定

**做**：
- 空态引导文案（提示去导入）。
- 底部固定"导入"主按钮（仅静态版式，无点击逻辑）。
- 条目卡片版式（封面占位块 / 书名 / 大小 / 右侧"···"），用静态演示项渲染。
- 用虚拟化列表容器承载卡片（渲染骨架定型，供 V03 直插真实数据）。
- 空态 / 有书态两态可分别展示（开发期切换，交付保留静态演示）。

**不做（对应后续版本，禁止预埋）**：
- 任何点击行为 / 状态管理 / 持久化 / 文件系统接入 / 系统文件选择 → V03 起。
- 真实数据模型 / 登记字段（书名 / 大小 / 正文来源）→ V03 引入。
- 编码识别、大文件分块读写 → V04。
- 删除书籍 → V05；点击进书 → V06。
- 导航库 / 其它任何第三方库（依赖纪律：本版**零新增第三方**，仅用 RN 核心组件 + 既有 safe-area-context）。

## 四、设计要点

1. **按页面分文件夹**：页面入口 [`src/screens/ShelfScreen/index.tsx`](../src/screens/ShelfScreen/index.tsx:1) 只保留布局与数据，页面静态样式放 `src/screens/ShelfScreen/styles.ts`；业务子组件 [`modules/ShelfBookRow/index.tsx`](../src/screens/ShelfScreen/modules/ShelfBookRow/index.tsx:1) 与其 `styles.ts` 内聚在同名文件夹；共享类型 `ShelfBook` 放 `src/types/book.ts`。样式与类型外置后组件文件保持精简；[`App.tsx`](../App.tsx) 不改动（纯增量升版铁律）。
2. **虚拟化容器**：用 RN 核心 [`FlatList`](../node_modules/react-native/index.js:59)（内部即 @react-native/virtualized-lists）。V02 传入静态演示数组；`ListEmptyComponent` 承载空态。**V03 直插真实数据 = 替换同一 data 源**，结构无需改动，天然满足"供 V03 直插真实数据"。
3. **两态数据源（开发期切换）**：模块顶层定义**只读静态演示数组常量**（有书态：若干条假条目，含书名 / 大小字段）；空态即 `data = []`。两态切换采用**模块顶层常量（数组内容）**控制：注释说明"交付保留有书态演示，改回空数组即可预览空态"。**不引入任何运行时开关 / state / props / 环境读取**（0 状态 0 副作用）。
   - 演示条目字段即卡片渲染所需最小字段：书名、大小（显示用，如"2.3 MB"）。字段名由实现方自定（不写命名规则），并与 V03 字段语义衔接。
4. **卡片版式对齐 UI 文档**（[`V2_UI设计.md:34`](../dev_docs/V2_UI设计.md:34)）：
   - 行内：左侧封面占位块（纯色圆角方块示意）｜中部书名 + 大小两行｜右侧"···"。
   - 卡片可加浅色背景 / 分隔线以达 UI 文档版式观感，均由实现方定。
5. **底部固定导入按钮**：UI 文档为"（ ＋ 导入小说 ）"底部主按钮。置于列表底部（`ListFooterComponent`）或整页固定底栏，二者实现方择一并说明。V02 仅静态呈现：用 View 模拟按钮版式（圆角主色块 + 文案），**不包 Pressable / 无 onPress**。底部避让安全区下插值（复用 `useSafeAreaInsets().bottom`）。
6. **空态引导**：替换 V01 的"占位"文案为引导型文案（提示书架为空、引导去导入）。具体用词由实现方在既定语义内自定（不写命名规则）。
7. **无不可达态**：V02 交付默认即有书态演示可见（静态卡片），空态可经演示数据切换预览；两种版式均不触发任何逻辑。

## 五、文件方案

| 文件 | 变化 | 职责 |
|---|---|---|
| [`src/screens/ShelfScreen/index.tsx`](../src/screens/ShelfScreen/index.tsx:1) | 重构扩展 | 完整书架静态页：标题栏 + 虚拟化列表（卡片）＋ 空态 + 底部导入按钮 + 安全区适配 |
| [`src/screens/ShelfScreen/styles.ts`](../src/screens/ShelfScreen/styles.ts:1) | 新增 | 页面静态样式与局部色彩常量 |
| [`src/screens/ShelfScreen/modules/ShelfBookRow/index.tsx`](../src/screens/ShelfScreen/modules/ShelfBookRow/index.tsx:1) | 新增 | 条目卡片行：封面占位 / 书名 / 大小 / 右侧"···" 静态渲染 |
| [`src/screens/ShelfScreen/modules/ShelfBookRow/styles.ts`](../src/screens/ShelfScreen/modules/ShelfBookRow/styles.ts:1) | 新增 | 条目卡片行静态样式 |
| [`src/types/book.ts`](../src/types/book.ts:1) | 新增 | 共享 `ShelfBook` 类型 |
| [`App.tsx`](../App.tsx) | 不动 | 最小根装配（纯增量，不改写旧代码） |

## 六、实施步骤（todo）

1. 重构 [`ShelfScreen/index.tsx`](../src/screens/ShelfScreen/index.tsx:1)：保留标题栏与安全区适配；以虚拟化列表容器为核心布局，接入空态与有书态两套静态数据源。
2. 实现条目卡片行版式：封面占位块 / 书名 / 大小 / 右侧"···"，纯静态渲染；全量中文注释。
3. 实现底部固定"导入"主按钮静态版式（含底部安全区避让）。
4. 实现空态引导布局；核对两态切换（改演示数据源）分别可预览、改动不崩。
5. 校验：`npm test`、`npm run lint`、`npx tsc --noEmit` 全绿（V01 能力仍可用）。
6. 编译运行验证（真机 / 模拟器，由你无线调试确认）：三种版式与 UI 文档一致，切换演示数据不崩。

## 七、验收口径（对应规格）

- 三种版式（空态引导 / 卡片条目 / 底部导入按钮）与 [UI 文档](../dev_docs/V2_UI设计.md:28) 一致。
- 改演示数据（空态 ↔ 有书态）不崩、可预览两种布局。
- 无任何点击行为 / 状态 / 副作用；无新增第三方依赖。
- 上一版（V01 启动直达书架、无崩溃）能力仍可用。

## 八、风险与说明

- RN 0.87.1 真机 Metro 可能继续出现 `ReactNativeFeatureFlags` 的"未列入 exports"WARN（V01 已诊断：上游包内部深引用，非本项目代码所致、非致命、自动回退文件解析）。本版引入 FlatList 会静态打包 virtualized-lists，故该 WARN 仍可能出现，属上游已知，不影响编译与运行；根治待 RN 升级补丁，不为此改动 Metro 配置。
