# 03 · 桌面端（Electron）

桌面端是产品核心，位于 `apps/desktop`，使用 electron-vite 构建（主进程 / 预加载 / 渲染层三套构建）。

## 目录结构

```
apps/desktop/src/
├── main/                 # 主进程（Node 能力）
│   ├── index.ts          # 窗口创建 + 全部 IPC handler 注册
│   ├── db.ts             # SQLite/FTS5 schema、迁移、CRUD、查询、统计
│   ├── enrich.ts         # 抓取 meta / 正文、链接探活、静态存档、AI 富化
│   ├── auto-classify.ts  # 纯本地规则分类与标签引擎
│   ├── license.ts        # 设备 ID、许可证验签、激活/注销
│   ├── sync.ts           # 云同步（与后端 /sync 对接）
│   ├── bridge.ts         # 本地 HTTP 桥接服务（插件 + MCP，带令牌鉴权）
│   ├── updater.ts        # 自动更新（electron-updater，仅打包版生效）
│   └── import-export.ts  # HTML/JSON/CSV/YAML 导入导出
├── preload/index.ts      # contextBridge 暴露 window.api
└── renderer/src/
    ├── App.tsx, store.ts (zustand), theme.ts, util.ts, i18n.tsx (中/英)
    └── components/        # Sidebar / BookmarkPanel / WebPreview /
                           # AIPanel / CommandPalette / SettingsView /
                           # PasteImportModal / StatsView / SmartFolderModal /
                           # AddBookmarkModal / LicenseGate / ListToolbar / GraphView
```

## IPC API（`window.api`）

预加载层把能力按域分组暴露，渲染层只通过 `window.api.*` 操作数据。完整分组：

| 分组 | 主要方法 |
| --- | --- |
| `categories` | `list / counts / create / rename / remove / move / reorder`、`seedPreset(roleId)`（按角色预设一键生成多级分类树） |
| `tags` | `list / counts` |
| `bookmarks` | `query / get / create / update / visit / remove / removeMany / restore / emptyTrash / trashCount / move / addTag / favoriteMany / readStateMany / reenrich / reenrichMany / importPaste` |
| `classify` | `run / accept / revert / getRules / setRules / setEnabled`（本地自动整理） |
| `dup` | `find / merge`（重复检测与合并） |
| `links` | `checkAll / check`（失效链接探活） |
| `snapshot` | `save / get / archive`（离线正文存档） |
| `smart` | `list / create / remove`（智能文件夹） |
| `stats` | `overview`（统计热力图） |
| `sync` | `run / lastAt`（手动云同步；`run` 返回成功或错误结果）、`getConfig / setConfig`（自动同步开关与间隔） |
| `activity` | `get / setEnrichPaused / retry / clear`（后台活动快照、富化队列暂停与重试） |
| `capture` | `getConfig / setShortcut / setCloseToTray`（全局快速收藏与关闭到托盘） |
| `ai` | `status / ask`（AI 面板检索/问答） |
| `graph` | `getConfig / setConfig`（嵌入配置）、`status`（向量统计+模式）、`data(opts)`（构建并返回图谱）、`docsForEmbedding`（取待嵌入文本，供渲染层本地模型用）、`storeVectors(items, model)` / `clearVectors`（向量增删）、`buildApi`（主进程用 API 批量算向量，带 `graph:progress` 事件）、`search(q, k)`（lexical/api 检索）、`searchByVector(vec, k)`（local 模式：渲染层算好查询向量后稠密检索） |
| `bridge` | `status`（桥接服务状态，含端口与访问令牌）、`resetToken`（重置令牌，旧令牌立即失效） |
| `settings` | `getLlm / setLlm / get / set` |
| `license` | `status / activate / deactivate / deviceId / getBackendUrl / setBackendUrl` |
| `io` | `importHtml / importJson / importCsv / importYaml / exportHtml / exportJson` |
| `app` | `version`（当前版本）、`checkUpdate`（手动检查更新）、`updateStatus`（取当前更新状态） |
| 其它 | `openExternal(url)`、`on(channel, cb)` 订阅主进程事件（如 `bookmarks:changed`、`capture:status`、`capture:reveal`、`update:status`、`graph:progress`） |

> IPC channel 命名采用 `域:动作`（如 `bookmarks:query`、`bookmarks:queryIds`、`license:activate`），在 `main/index.ts` 内用 `ipcMain.handle` 注册，与 preload 一一对应。

### `bookmarks:create` 返回结构与重复处理

`bookmarks:create` 返回 `{ bookmark, duplicate: boolean }`，**不再在 URL 重复时抛异常**：

- 新建成功：`{ bookmark, duplicate: false }`，并入队 AI 富化。
- URL 已存在：handler 捕获重复错误，用 `getBookmarkByUrl(url)`（`db.ts`，按 `url_hash` 查未删除记录）取回现有记录，返回 `{ bookmark: existing, duplicate: true }`。

这样渲染层（`store.addBookmark` → `AddBookmarkModal`）能定位到现有收藏并提示「该网址已收藏」，**避免出现 `Error invoking remote method 'bookmarks:create'` 的技术报错**。`util.cleanIpcError()` 用于剥离 IPC 报错前缀，仅向用户展示真正信息。

### 无 AI Key 的本地自动整理（#20）

- `main/auto-classify.ts` 是无 Electron / 数据库依赖的纯分类器：域名规则按标准化主机名匹配；关键词规则与分类名称回退只检查标题、描述和 URL 路径/查询，不扫描正文摘录；类别候选优先级为域名规则、关键词规则、相似分类投票、分类名称回退。规则标签合并去重，最多五个。
- 相似分类投票仍使用 `graph.ts` 的完整词法文档文本（标题、描述、标签、正文摘要和域名），与规则匹配文本分开。
- `graph.ts` 的 `categoryVotes()` 复用词法 TF-IDF 索引，投票只采纳手工分类邻居并排除自动分类项；专用索引缓存 30 秒，即使库数据版本变化也复用，避免批量入库时反复拟合。
- `local_classify_enabled` 未设置时默认开启；`local_rules` 保存用户规则 JSON。后台富化在 AI 未启用或无 Key、收藏未删除且 `local_classified_at` 为空时自动整理；站点元数据抓取失败时仍可用收藏现有文本整理。AI 已配置的富化路径不变，未配置 AI 时 `ai_state` 为 `skipped`。
- `classify.run(ids?)` 是显式操作，不受 `local_classified_at` 限制；省略 ids 时只处理未删除且无分类的收藏。它只给空分类补分类，绝不覆盖现有分类。`accept(ids)` 清除自动标记并把自动标签转为用户标签；`revert(ids)` 只移除仍标记为自动的分类和标签，保留用户内容及 `local_classified_at`，避免后台自动重加。
- SQLite 用 `bookmarks.auto_category`、`bookmarks.local_classified_at` 与 `bookmark_tags.source` 保存本地来源。卡片、表格与预览以“自动”标记 / 虚线标签提示来源；预览和批量菜单可一键接受或撤回。设置 →「自动整理」可启停后台整理、手动整理未分类收藏，以及维护域名、关键词、候选分类和标签规则。
- 相关源码：`main/{auto-classify,graph,db,index}.ts`、`preload/index.ts`、`renderer/src/components/{BookmarkItemParts,BookmarkPanel,BookmarkTable,WebPreview,ListToolbar,SettingsView}.tsx`、`renderer/src/{i18n.tsx,styles.css}`。测试：`test/{auto-classify,library}.test.ts`。

### 抓取状态与需要处理视图（#23）

- 每条收藏保存本地抓取状态、错误码、尝试次数、下次重试时间、有效跳转地址和替换前地址；这些字段只留在本机，不进入云同步载荷。
- 主进程每分钟调度最多 50 条到期重试，并在每 15 秒的网络轮询中补查到期项；离线转在线及系统恢复时最多重新排队 200 条等待联网的收藏。退避间隔逐步增长，最多重试 5 次（含初次共 6 次尝试）；TLS 及不可重试 HTTP 状态不会自动重试。
- `bookmarks:attentionCount` 提供侧栏计数；`BookmarkQuery.needsAttention` 汇集抓取失败、失效及已重定向链接。侧栏「需要处理」支持批量重试、使用 Wayback 存档地址和移入回收站；详情与右键菜单还可更新为已知跳转地址。
- preload 暴露 `bookmarks.retryFetch(ids)`、`bookmarks.useArchive(ids)` 与 `bookmarks.useFinalUrl(ids)`。替换地址会保留最初 URL 并检查重复；`bookmark:updated` 的合并刷新同步更新列表和侧栏计数。
- 相关源码：`main/{fetch-status,enrich,db,index}.ts`、`preload/index.ts`、`renderer/src/{store.ts,i18n.tsx}`、`renderer/src/components/{Sidebar,ListToolbar,BookmarkPanel,BookmarkTable,BookmarkItemParts,LinkStatusBadge,WebPreview}.tsx`。测试：`test/{fetch-status,library,store,library-components}.test.ts`。

### 定时自动云同步

`sync.ts` 在手动同步（`runSync`）之外提供定时自动同步：

- 配置存于 SQLite `settings` 表：`sync_auto_enabled`（`'1'`/`'0'`）与 `sync_auto_interval_min`（默认 30，最小 5）。
- `getSyncConfig()` / `setSyncConfig(cfg)` 读写配置；`setSyncConfig` 写库后调用 `scheduleAutoSync()` 热更新定时器（`setInterval`，并 `unref()` 不阻塞退出）。
- `initAutoSync()` 在 `app.whenReady` 后延迟启动（避开冷启动高峰）：若已开启则先尝试同步一次再起定时器。
- 定时回调内 `runSync().catch(() => undefined)`：未激活 / 网络异常时静默跳过，不打断用户。
- 系统托盘的「暂停自动同步」只影响启动时和定时器触发的自动同步；手动 `sync:run` 不受影响。暂停状态仅保存在内存中，重启后恢复为未暂停。

设置页 `SettingsView` 提供「云同步」分组：`自动云同步` 开关 + `同步间隔（分钟，最小 5）`，经 `window.api.sync.getConfig/setConfig` 读写。

### 系统托盘、全局快捷键与拖放快速收藏（#19）

- 主进程从 `resources/tray.png` 创建托盘图标（同时打包 `tray@2x.png`），提示为「智藏 ZhiCang」。单击或双击显示并聚焦主窗口；托盘菜单提供显示窗口、快速收藏剪贴板链接、暂停自动同步和退出。托盘不可用时记录错误并继续启动。
- 全局快捷键默认 `CommandOrControl+Alt+S`，设置键为 `quick_capture_shortcut`；空字符串表示停用。启动时注册存储值（未设置时使用默认值）。注册冲突或 accelerator 无效会通过系统通知提示，并由 `capture:status` 广播；设置页可录制组合、保存、恢复默认或停用，失败不会覆盖原设置且会显示警告。快捷键从剪贴板提取首个有效 HTTP(S) 链接或 `www.` 域名；通知按 `ui_lang` 本地化，点击成功通知会显示窗口并定位新建或已有收藏。
- 通用设置中的「关闭窗口时最小化到托盘」由 `close_to_tray`（`'1'`/`'0'`，默认 `'0'`）控制。非 macOS 上启用且托盘可用时，关闭主窗口只隐藏窗口；托盘「退出」仍会结束应用。macOS 保持原有关闭行为。
- 可以将带 `text/uri-list` 或 `text/plain` 的外部链接拖到主窗口收藏；URI 列表取首个非注释行，使用与剪贴板一致的 URL 提取逻辑。内部收藏/分类拖拽不会触发，预览 `<webview>` 目标会被忽略；主窗口 `will-navigate` 守卫阻止意外离开应用页面。
- `window.api.capture` 暴露 `getConfig()`、`setShortcut(accel)`、`setCloseToTray(v)`；`capture:status` 推送注册状态，`capture:reveal` 请求渲染层定位收藏。设置页位于「设置 → 快捷键」和「设置 → 通用」。
- 相关源码：`main/{index,quick-capture,tray,sync}.ts`、`preload/index.ts`、`packages/shared/src/quick-capture.ts`、`renderer/src/App.tsx`、`renderer/src/{shortcuts.ts,i18n.tsx}`、`renderer/src/components/{SettingsView,Sidebar}.tsx`、`renderer/src/styles.css`、`resources/{tray,tray@2x}.png`。测试：`test/{quick-capture,tray,shortcuts}.test.ts`。

### 首启分类目录初始化（按角色）

首次进入应用（`settings` 表无 `onboarded='1'`）时弹出 `OnboardingModal`，让用户按角色一键生成一套标准多级分类树：

- 角色模板定义在 `@zhicang/shared` 的 `CATEGORY_ROLE_PRESETS`（`RolePreset[]`，每个含 `id/label/desc/icon` 与 `CategoryNode[]` 树）：程序员/开发者、产品经理、UI/UX 设计师、测试工程师、方案顾问/售前、通用。`icon` 为字体图标标识（`code/product/design/experiment/solution/appstore`），由 `OnboardingModal` 映射到 Ant Design Icons 渲染（不使用 emoji）。
- 选角色 → `window.api.categories.seedPreset(roleId)` → 主进程 `seedRolePreset()` 调 `applyCategoryTree()` 递归落地（保留 parent_id 层级），返回 `{ created }`。
- 也可「导入 YAML 分类树」（复用 `io.importYaml`，已支持嵌套 children 保留层级）或「暂不，自己新建」。
- 完成后写入 `settings.onboarded='1'`，重启不再弹出；导入导出菜单亦有「按角色生成分类目录」入口可随时再次打开。

## 渲染层组件

| 组件 | 职责 |
| --- | --- |
| `LicenseGate.tsx` | 启动门禁：未激活时显示激活 / 试用界面 |
| `OnboardingModal.tsx` | 首启引导：按角色（`CATEGORY_ROLE_PRESETS`）一键生成多级分类目录 / 导入 YAML 树 / 跳过 |
| `Sidebar.tsx` | 左侧导航：全部/星标/稍后读/回收站（固定项，不再与同名分类重复）；分类**多级目录树**（由扁平 `parentId` 构建父→子映射，缩进渲染、caret 折叠/展开、父级显示「自身+子孙」聚合计数）。目录右键菜单：重命名 / 新增下级 / **新增同级** / 删除（删除时收藏与子目录上提到上级，见数据模型）。**跨层级拖拽**：拖目录到另一目录行上=成为其子级；拖到目录间的缝隙（`CatGap`）=同级重排或上提为顶级（经 `categories.move`+`categories.reorder`，禁止拖入自身子孙）。点击目录展示「自身+所有子孙」的收藏。**父分类默认折叠**（仅记录被展开节点的 `expanded` 状态），分类目录标题栏提供「全部展开/折叠」切换，避免大型角色预设目录把侧栏一次铺开过长；行高/间距经收紧以提升信息密度 |
| `BookmarkPanel.tsx` | 中间列表/卡片视图、右键菜单、多选批量浮条、分块加载与虚拟滚动；卡片封面由 `CardCover.tsx` 根据图像长宽比适配；`Favicon` 组件按 `util.faviconCandidates()` 逐级回退（富化 favicon → 站点 `/favicon.ico` → 公共服务 → 首字母占位）。**空状态**由 `library-presentation.ts` 按范围区分：全部空库引导首条收藏、星标/分类为空引导查看全部、条件零结果引导清除条件、收件箱为整理完成态、回收站无新增引导；每种空态仅一个主动作。批量粘贴固定在操作栏，新增沿用全局入口（空库额外提供首条引导），不再在零结果工具栏堆叠新增按钮；「按角色生成分类目录」属初始化专用操作，仅由首启引导与导入导出菜单入口触发，不放在空状态 |
| `WebPreview.tsx` | 右侧网页实时预览（webview）+ 地址栏 + 工具条（星标/阅读模式/编辑/重新富化/外部打开）。webview 用标准桌面 Chrome UA + 持久分区 `persist:webview`（保留登录态）；监听 `did-fail-load`，失败时显示可读提示与「在浏览器打开 / 阅读模式」兜底，避免右侧空白（忽略 errorCode -3 与非主框架错误） |
| `CommandPalette.tsx` | 命令面板（命令 + 收藏模糊搜索），由 Ctrl+K 或顶栏搜索框右侧的「Ctrl K」按钮**显式**打开；顶栏搜索框本身做内联关键词筛选（回车生效），不再在聚焦时自动弹出面板 |
| `AIPanel.tsx` | 右侧 AI 面板，自然语言检索/问答 |
| `GraphView.tsx` | 独立知识图谱视图（`react-force-graph-2d` 力导向 canvas）：节点标题标签、分类/域名着色、悬浮信息卡与可点击图例；点收藏定位并返回列表，分类/标签枢纽跳转对应筛选；语义检索高亮、边类型/枢纽/语义近邻数开关及向量构建 |
| `embedder.ts` | 本地模型嵌入器（渲染层）：运行时从 CDN 动态加载 transformers.js（ESM+WASM，不打进安装包），首次在线下载模型并浏览器缓存，之后离线；mean pooling + L2 normalize，算好向量经 `graph.storeVectors` 回传主进程 |
| `StatsView.tsx` | 独立统计视图：访问热力图 / 高频域名 / 最常访问 |
| `SettingsView.tsx` | 独立设置视图；左侧分组导航包含通用、授权、AI、自动整理、图谱、网络、快捷键，右侧配置语言、大模型、本地分类规则、嵌入来源、桥接端口与访问令牌、自动更新等 |
| `ViewHeader.tsx` | 图谱、统计、设置共用的返回收藏标题栏 |
| `PasteImportModal.tsx` | 批量粘贴链接导入 |
| `SmartFolderModal.tsx` | 智能文件夹规则编辑 |
| `AddBookmarkModal.tsx` | 新增收藏 |
| `ListToolbar.tsx` | 主内容区头：目录标题+数量、范围说明、统一排序/筛选/全选/批量粘贴操作行；多选时只替换操作行，标题与条件不消失，低频批量动作收进更多菜单 |

### 渲染层按需加载（启动加速）

`App.tsx` 用 `React.lazy` + `Suspense` 按需加载独立视图与弹窗。图谱、统计、设置按当前应用视图挂载；新增收藏、命令面板、智能文件夹、AI 面板、粘贴导入与首启引导仍按需显示，其中 `OnboardingModal` 保持模态形式。

- 收益最大的是 `GraphView`——它依赖较重的 `react-force-graph-2d`（含 d3），被拆为独立 chunk，仅进入知识图谱时才加载。
- 启动主包从约 2.9 MB 降到约 2.2 MB；其余弹窗各自成块按需加载。
- 核心布局（`Sidebar` / `BookmarkPanel` / `ListToolbar` / `WebPreview` / `LicenseGate`）保持同步加载，保证首屏即时可用。
- `embedder.ts`（transformers.js）本就运行时从 CDN 动态加载，不打进安装包。

### 状态管理

`store.ts` 使用 zustand 维护：当前导航（`nav`）、查询条件、视图模式（list/card）、多选集合、分类/标签缓存及分块加载状态。组件读取派生状态、调用 `window.api` 后刷新。

主进程事件刷新合并：`App.tsx` 收到 `bookmark:updated` 时先用 `applyUpdatedBookmark` 即时更新当前行，再与 `bookmarks:changed` 共用一个 250ms 的合并定时器重查列表 / 分类 / 标签。批量富化、探活、导入期间连续到达的事件只触发一轮查询。主进程侧 `links:progress` 最多每 200ms 推送一次（最后一条必发），批量探活经 `listLinkTargets()` 只读取 `id / url`。

### 后台活动与状态栏（#24）

28px 状态栏显示富化队列进度与暂停/继续、正在运行的链接探活进度、同步状态，以及最近错误数量；点击状态段打开右侧「后台活动」面板。面板可控制富化队列、开始探活、立即同步，并列出最近 50 条活动及可重试项。链接或收藏标题可定位回列表。

主进程 `ActivityLog` 按键去重并保留最多 50 条；`activity:status` 携带完整快照，广播最多每秒 4 次并带尾沿更新。`activity:get / setEnrichPaused / retry / clear` 提供快照、队列暂停/继续、按活动重试与清空记录。暂停只阻止新富化任务开始，已运行任务继续完成，重启后队列恢复运行。同步错误沿用本地持久化 `sync_last_error`，在之后一次成功同步时清除；状态栏和面板会持续展示错误原因。

启动时若 `sync_last_error` 非空，会用它初始化同步错误活动。抓取活动携带原因码，面板按 `linkStatus.reasons.*` 转为本地化文本；富化队列空闲时面板不显示空进度条或暂停按钮。`sync:run` 将异常封装为 `{ ok: false, error }`，store 会把失败原因传给手动同步入口的错误提示。`bookmarks:purge` 与 `bookmarks:emptyTrash` 删除完成后广播 `bookmarks:changed`，刷新当前列表与侧栏计数。

来源：`main/activity.ts`、`main/index.ts`、`main/sync.ts`、`preload/index.ts`、`renderer/src/{store.ts,components/StatusBar.tsx,components/ActivityPanel.tsx,components/LinkStatusBadge.tsx,components/CommandPalette.tsx}`。

> 注意（历史教训）：右键菜单项构造必须是**纯函数**（`contextMenuItems(b, categories, isTrash)`），不能在列表 `.map()` 内调用 React hook，否则收藏数量变化会触发「Rendered more hooks」崩溃。详见 [wiki/10](./10-Build-And-Release.md) 的踩坑记录。

## 本地桥接服务

主进程启动后通过 `bridge.ts` 在 `127.0.0.1:38121`（端口可在设置里改）开 HTTP 服务，仅监听本机，供插件与 MCP 复用：

| 方法 | 路由 | 说明 |
| --- | --- | --- |
| GET | `/api/ping` | 健康检查，返回名称/版本（**免令牌**，供发现） |
| GET | `/api/search?q=&limit=` | 全文检索收藏 |
| GET | `/api/recent?limit=` | 最近收藏 |
| GET | `/api/bookmark/:id/content` | 取离线正文存档 |
| POST | `/api/capture` | 收藏单个 URL（可带 title/description/html/tags） |
| POST | `/api/capture/batch` | 批量收藏（`urls[]` 或 `text` 中自动提取 URL） |

`extractUrls(text)` 用正则从任意文本提取并去重 URL，是「批量粘贴导入」与插件批量收藏共用的工具。

### 桥接鉴权与防护（令牌 + Origin + Host）

桥接服务仅监听 `127.0.0.1`，并叠加三层校验，防止任意网页经用户浏览器对本机服务发起 CSRF / DNS-rebinding 写入：

- **访问令牌**：首次启动生成随机令牌（`getBridgeToken()`，`randomBytes(24).hex`，持久化于 `settings.bridgeToken`）。除 `/api/ping` 与预检外，所有请求必须携带匹配令牌（`Authorization: Bearer <token>` 或 `X-Zhicang-Token`），否则 401。设置页可一键重置（`bridge:resetToken`，旧令牌立即失效）。
- **Origin 校验**：仅放行 `chrome-extension://` / `moz-extension://` 与本机回环来源；其余网页来源返回 403。
- **Host 校验**：`Host` 头必须指向 `127.0.0.1`/`localhost`（防 DNS-rebinding），否则 403。

> 插件与 MCP 需在配置中带上该令牌：插件存于 `chrome.storage.local` 的 `bridgeToken`，MCP 读环境变量 `ZHICANG_BRIDGE_TOKEN`。详见 [wiki/08](./08-Browser-Extension.md) 与 [wiki/09](./09-MCP.md)。

## 自动更新（electron-updater）

`updater.ts` 基于 `electron-updater`，**默认停用**。只在已打包版本、更新开关启用且真实源有效时检查：

- `autoDownload=false`、`autoInstallOnAppQuit=false`。发现版本后用户明确下载，完成后确认重启安装。
- `disabled / checking / available / progress / downloaded / error` 状态通过 `update:status` 通知设置界面；未提供源与 dev 模式均明确说明原因，不静默假成功。
- 0.2.0 已移除原 GitHub 默认发布源。发行者可配置真实 HTTPS generic 目录，须正确托管 `latest.yml` 与安装包；本次未发布或验收线上更新。打包细节见 [wiki/10](./10-Build-And-Release.md)。

## 国际化（i18n，中/英）

渲染层 `i18n.tsx` 提供轻量 React Context 方案（无第三方 i18n 库）：

- `STRINGS` 按「命名空间.字段」组织既有中/英文案（本轮新增配置/引导文案优先中文）；`t(key, vars?)` 按点号路径查找并插值 `{var}`，英文缺键回退中文。
- `I18nProvider` 在 `main.tsx` 包裹应用，`Root` 据当前语言切换 antd `ConfigProvider` 的 `locale`（`zhCN`/`enUS`）。
- 语言持久化于 `localStorage('zc-lang')`，首次按 `navigator.language` 自动判定（非中文→英文）；切换时同步写入主进程 `settings.lang`（供更新弹窗等原生 UI 本地化）。
- 切换入口两处：标题栏 `GlobalOutlined` 一键切换按钮，以及 `SettingsView` 的「语言」下拉。
- 非 React 模块（`util.ts`）经导出的 `getLang()` / `translate(lang, key, vars)` 读取当前语言（如 `relativeTime`、`cleanIpcError`）。

> 品牌字「智」logo、`CATEGORY_ROLE_PRESETS` 中文分类数据与代码注释属内容/数据，未做 i18n。

## 深色模式（主题）

主题支持浅色、深色、跟随系统三种模式。设置 → 通用可切换模式；标题栏 / 原生菜单的深色切换会切到当前有效主题的显式相反模式，命令面板也可直接选择跟随系统。`store.dark` 是由 `themeMode` 与 `systemDark` 解析出的当前有效主题。

- `zc-theme` 保存 `light` / `dark` / `system`；无有效值时从旧 `zc-dark` 迁移（`1`→深色、`0`→浅色），否则默认跟随系统。主进程 settings 同步保存 `ui_theme`，并继续写入有效主题 `ui_dark` 以兼容旧版本。
- App 订阅 `matchMedia('(prefers-color-scheme: dark)')`，跟随系统时立即响应操作系统主题变化。主进程启动时先从 `ui_theme`（或旧 `ui_dark`）设置 `nativeTheme.themeSource`，再创建窗口；渲染层经 `window:setChrome(lang, dark, mode)` 同步语言、模式和窗口底色。
- **Antd 组件**：`main.tsx` 的 `Root` 据有效 `dark` 切换 `ConfigProvider` 的 `algorithm`（`darkAlgorithm`/`defaultAlgorithm`）与 `theme.ts` 的 `darkTheme` tokens。
- **自定义布局与浮层**：`App.tsx` 把 `zc-dark` 类挂到 `document.body`，使 Modal/Drawer/Dropdown/message 等 portal 浮层同步主题。基础表面、文字、边框、悬停、占位、阴影和警告色使用 `styles.css` 中的 `--zc-*` 变量；新增样式应使用这些变量，不要依赖硬编码浅色或补写 `.zc-dark` 覆盖。内嵌网页预览加载时使用主题表面色。
- 相关源码：`renderer/src/theme.ts`、`renderer/src/store.ts`、`renderer/src/App.tsx`、`renderer/src/styles.css`、`renderer/src/components/{SettingsView,CommandPalette,WebPreview}.tsx`、`main/index.ts`、`preload/index.ts`。测试：`test/theme.test.ts`。

## 知识图谱 / 语义检索引擎

主进程 `graph.ts` 是图谱与检索核心（无渲染依赖）：`docText()` 拼接标题(2x)/描述/标签/正文/域名；`tokenize()` 拉丁词 + 中文 unigram/bigram；`TfIdf` 类做稀疏向量编码；`buildGraph(opts)` 装配节点（收藏 + 可选分类/标签枢纽）与边（同分类 / 共享标签 / 语义 Top-K 余弦近邻，语义建边上限 1200 节点防卡顿）。语义边优先用 `embeddings` 表的稠密向量，无则即时 TF-IDF 兜底（兜底阈值更低以适配 TF-IDF 量纲）。词法索引（全库文档 + IDF + 各文档稀疏向量）按 `dataVersion()` 缓存在主进程内存中，库无写入时连续检索与重复打开图谱直接复用，任何写入后下次使用时重建；语义近邻每对文档只算一次相似度。检索：`lexicalSearch`（TF-IDF）/ `denseSearch`（已存向量余弦 Top-K）/ `apiEmbed`（OpenAI 兼容 `/embeddings`）。三种嵌入模式：`lexical`（离线零依赖）、`local`（渲染层 transformers.js）、`api`（联网+Key），默认 `local`；lexical/已下载本地模型在本地计算，API 模式会向所配置模型服务发送相应内容，并非全部不上传。首次本地模型需要下载 CDN/WASM/模型资源。

渲染层按收藏节点的分类或域名着色，默认分类模式（无分类收藏时默认域名），选择保存在 `zc-graph-color`。节点标题使用固定屏幕字号并按 Unicode 码点截断；节点悬停显示标题、域名、分组、标签或枢纽关联数。画布左下角图例只统计收藏，可点击强调分组；悬停、语义检索和图例强调依次按悬停优先。点击收藏节点调用 `revealBookmark` 定位并选中列表项；分类和标签枢纽分别打开对应分类或标签筛选。

## 相关源码

- `apps/desktop/src/main/index.ts` / `db.ts` / `bridge.ts` / `updater.ts` / `enrich.ts` / `license.ts` / `sync.ts` / `import-export.ts` / `graph.ts`
- `apps/desktop/src/preload/index.ts`
- `apps/desktop/src/renderer/src/`（App.tsx / store.ts / util.ts / graph-display.ts / i18n.tsx / embedder.ts / main.tsx / components/*）
- 测试：`apps/desktop/test/bridge.test.ts`（桥接鉴权 + Origin/Host 校验）


## 2026-11 本地交付补充

本次调整见 [交付记录](../docs/DELIVERY-2026-11.md)。工作台分主/次工具栏、三栏内容区与状态栏；新增支持自定标题/标签，详情可编辑标签。`bookmarks:purge(ids)` 只允许硬删回收站所选记录（UI 确认），单条永久删除不再调用 emptyTrash。离线阅读用无脚本沙箱 iframe，不能访问 preload。store 对列表/详情请求按序号防竞态，失败可重试。JSON v2 可跨库恢复分类层级和收藏元数据，但不含存档、智能目录、设置或许可证。

### 主内容区布局优化（2026-11-22）

- `App.tsx` 新增语义化工作区：未选中/已选记录不在当前列表时不占据右侧预览空间；点击记录后展开，关闭详情只改变 UI 折叠状态，保留选择/筛选/已挂载的笔记和 webview，并把焦点还给原记录（不主动跳顶）。
- `styles.css` 使用工作区/列表容器查询：宽屏按 `clamp(330px, 36%, 450px)` 分配列表，阅读区使用余宽；主区小于 710px 时详情覆盖为阅读面板，列表暂时不可聚焦，关闭恢复。未选时列表/卡片使用全部主区，不再显示双空态。
- `WebPreview.tsx` 标题与关闭入口独立，阅读/外部打开为直接操作，编辑/引用/归档等从更多菜单访问；标签默认 3 个，可展开，详情头限高并独立滚动，为正文保留空间。修复首次阅读提取时无加载反馈及错误后重试/返回网页时的事件重新绑定。
- `NoteEditor.tsx` 笔记正文可展开/收起，但始终挂载；保存状态始终保留在笔记标题中。折叠不取消草稿或自动保存；笔记区域不触发全局 Ctrl/Cmd+N/K。
- 相关源码：`renderer/src/library-presentation.ts`、`App.tsx`、`components/{ListToolbar,BookmarkPanel,WebPreview,NoteEditor}.tsx`、`styles.css`。测试：`test/library-presentation.test.ts`（纯展示策略）、`test/library-components.test.ts`（受控状态的静态组件渲染，非 GUI/E2E）。

### 可调整三栏布局与窗口状态

- 侧栏与列表、列表与预览之间各有一条分隔条（`components/Splitter.tsx`）：拖动或聚焦后按 ←/→ 调整，双击恢复默认宽度。宽度上下限与默认值定义在 `renderer/src/layout.ts`（侧栏 168–380，默认 218；列表 300–900，默认 400），保存在 `localStorage` 的 `zc-sider-w` / `zc-list-w`。`App.tsx` 把宽度写成 `.zc-body` 上的 CSS 变量 `--zc-sider-w` / `--zc-list-w`，`styles.css` 消费；列表宽度始终给预览区留出至少 320px。拖动期间 `body.zc-resizing` 关闭内嵌 webview 的指针事件，避免拖进网页后丢失事件。
- 侧栏可折叠：次工具栏最左侧按钮或 Ctrl/Cmd+B，状态保存在 `zc-sider-collapsed`。
- 窗口位置、大小与最大化状态保存在 settings 表的 `window_state`（移动 / 缩放后 400ms 防抖写入，关闭时再写一次，尺寸取还原后的 `getNormalBounds()`）。启动时 `main/window-state.ts` 的 `resolveWindowState()` 对照当前各屏幕工作区校验：标题栏不在任何屏幕内（例如副屏已拔掉）时丢弃位置交给系统摆放，尺寸收敛到最小值与所在屏幕之间。
- 相关源码：`main/window-state.ts`、`main/index.ts`（`createWindow`）、`renderer/src/layout.ts`、`components/Splitter.tsx`、`App.tsx`、`styles.css`。测试：`test/layout.test.ts`。

### 自绘标题栏与应用菜单

- 主窗口在 Windows / Linux 上无边框（`frame: false`），macOS 用 `titleBarStyle: 'hiddenInset'` 保留红绿灯。渲染层的 `.zc-header` 即标题栏与拖拽区（`-webkit-app-region: drag`，其中的按钮 / 输入框逐个 `no-drag`），包含菜单按钮、Logo、搜索框、视图切换、新增、导入导出；非 macOS 末尾是 `components/WindowControls.tsx` 画的最小化 / 最大化 / 关闭。标题栏跟随应用主题。
- 应用菜单结构定义在 `main/menu.ts`（纯数据，`buildMenu(lang, isMac)`，中英文两套标签）：文件、编辑、视图、工具、帮助。`index.ts` 的 `installMenu()` 转成原生菜单；菜单项点击后向渲染层发 `menu:command`，`App.tsx` 的 `menuActions` 表执行对应功能（帮助 → 使用文档由主进程直接打开）。无边框窗口没有菜单栏，标题栏最左的菜单按钮通过 `window:popupMenu` 弹出同一份原生菜单，快捷键始终生效。
- 快捷键由 `renderer/src/shortcuts.ts` 集中定义；完整清单、列表键操作与上下文菜单见下方「键盘操作与上下文菜单（#14）」。N / K / B 等渲染层快捷键在可编辑区域内放行。
- 新增 IPC：`window:minimize` / `window:toggleMaximize` / `window:close` / `window:isMaximized` / `window:popupMenu(x, y)` / `window:setChrome(lang, dark, mode)`（语言或主题变化时重建菜单、设置 `nativeTheme.themeSource`、更新窗口底色，并记入 settings 的 `ui_lang` / `ui_dark` / `ui_theme` 供下次启动使用）；事件 `window:maximized`、`menu:command`。preload 暴露为 `window.api.win.*` 与 `window.api.platform`。
- 原次工具栏里的深色、语言按钮移入「视图」菜单。
- 相关源码：`main/menu.ts`、`main/index.ts`、`preload/index.ts`、`components/WindowControls.tsx`、`App.tsx`、`styles.css`。测试：`test/menu.test.ts`。

### 紧凑表格列表（#13）

- 列表模式使用 28px 行高的表格，包含标题、域名、分类、标签与添加时间；标题支持 `title_asc` / `title_desc`（SQLite `NOCASE`），添加时间支持新旧排序。四个数据列可拖动调整宽度，双击恢复默认，宽度写入 localStorage。
- 行支持 Shift 范围选择、Ctrl/Cmd 切换选择，表头复选框选择当前筛选结果；行上下文菜单、拖放与键盘打开预览保留。列在列表面板较窄时逐级收起，工具栏空间不足时将粘贴、展开详情、筛选和全选收纳到「更多」菜单。
- 相关源码：`renderer/src/components/{BookmarkPanel,BookmarkTable,BookmarkItemParts,ListToolbar}.tsx`、`renderer/src/selection.ts`、`renderer/src/layout.ts`、`renderer/src/styles.css`、`main/db.ts`、`packages/shared/src/types.ts`、`renderer/src/i18n.tsx`。测试：`test/selection.test.ts`、`test/layout.test.ts`、`test/library.test.ts`。

### 虚拟滚动与跨批量选择（#21）

- 列表和卡片视图不再分页。store 以 `CHUNK = 200` 查询首批数据，滚动接近已加载末尾时通过 `loadMore()` 追加下一批并按 ID 去重；普通刷新根据当前锚点限制查询范围，避免已加载 2 万条后每次变更都重新查询全量。
- `@tanstack/react-virtual` 只渲染视口附近的行：表格按与 CSS 一致的 28px 行高虚拟化并保留粘性表头；卡片按网格行虚拟化，使用 ResizeObserver 测量列数和动态行高。表格距末尾 40 行、卡片距末尾 5 行时预取下一批。列表查询使用 `BookmarkQuery.slim`，不传网页正文摘录；详情查询仍可返回摘录。
- `bookmarks:queryIds` 与 `bookmarks:query` 共用筛选和排序逻辑，但不分页。Ctrl/Cmd+A、列表表头和工具栏的「全选筛选结果」会取得全部匹配 ID，因此批量操作不受当前已加载数量限制。
- 滚动锚点和已加载数量按 `${nav.type}:${nav.id ?? ''}|${view}` 保存在 renderer 会话内：记录首个可见收藏索引及相对行起点的像素偏移，切换导航/视图或从独立视图返回时恢复；恢复完成前忽略滚动事件，防止清空列表时的滚动钳制覆盖记忆。改变筛选、搜索或排序时回到顶部并清除对应记忆。定位收藏通过 store 的 `scrollRequest` 先滚动虚拟项再聚焦。
- 相关源码：`main/db.ts`、`main/index.ts`、`preload/index.ts`、`renderer/src/store.ts`、`renderer/src/virtual-list.ts`、`renderer/src/useStableCallback.ts`、`renderer/src/App.tsx`、`renderer/src/components/{BookmarkPanel,BookmarkTable,ListToolbar}.tsx`。测试：`test/{library,store,virtual-list}.test.ts`。

### 撤销批量操作（#22）

- 主进程 `UndoStack` 只保留最近 20 步，ID 单调递增并仅在应用重启时清空。删除、移动、加标签、星标和阅读状态操作在执行前按操作字段捕获快照；撤销只恢复这些字段，避免覆盖后续无关编辑。
- `undo:run(expectedId?)` 按最近一步恢复并返回 `{ kind, count, ids }`；`undo:peek` 返回栈顶摘要。删除、移动、加标签、星标和阅读状态 IPC 成功时返回 `{ undo: { id, kind, count, detail? } }`；其中 detail 用于区分星标开关和已读/未读。空 ID 列表不入栈；回收站恢复、永久删除和清空回收站本身不可撤销。
- 数据库在单个事务中跳过已永久删除的收藏、恢复字段并将 `updated_at` 更新为当前时间；标签快照保留 `user` / `auto` 来源并同步 FTS。撤销新建标签时仅在没有任何关联后删除该标签；分类移动不修改列表排序字段。
- 渲染层把每个撤销操作显示为可撤销 toast，按钮仅撤销产生该 toast 的 ID；若该操作已不是栈顶会提示“只能撤销最近一步操作”。Ctrl+Z（Windows/Linux）或 Cmd+Z（macOS）撤销最新一步；输入框等可编辑目标保留原生撤销，打开 Modal 或 Dropdown 时不处理。原生 Edit 菜单的 undo 角色不变。
- 相关源码：`main/{db,undo,index}.ts`、`preload/index.ts`、`renderer/src/{store,shortcuts,App,i18n.tsx}`、`renderer/src/components/{UndoToast,BookmarkItemParts,Sidebar,ListToolbar}.tsx`。测试：`test/{library,undo,shortcuts}.test.ts`。

### 卡片封面裁切与无图占位（#17）

- 卡片封面固定为 1.91:1。`coverFit()` 将有效尺寸且比例在 1.5–2.4（含边界）的横幅设为 `cover`；小于 160px 的图标、方形/竖图和超宽图使用居中 `contain`，无效尺寸使用占位。
- 图片加载期间保留占位底图；缺图、加载失败或尺寸无效时显示域名 favicon、域名文字和首字母水印。占位背景按域名着色并叠在主题画布色上；`contain` 图片带 10px 内边距，避免裁掉标志。
- 按图片 URL 缓存检测到的适配方式，卡片重渲染或虚拟化后可复用；失败也缓存为占位，避免反复显示空框。
- 相关源码：`renderer/src/cover.ts`、`renderer/src/components/{CardCover,BookmarkPanel,BookmarkItemParts}.tsx`、`renderer/src/styles.css`。测试：`test/cover.test.ts`。

### 键盘操作与上下文菜单（#14）

- `renderer/src/shortcuts.ts` 是快捷键单一来源；Settings →「快捷键」按全局 / 列表分组显示，帮助菜单「键盘快捷键」及 Ctrl/⌘+/ 可直接打开该页。`Mod` 在 Windows / Linux 显示为 Ctrl，在 macOS 显示为 ⌘。

| 分组 | 按键 | 操作 |
| --- | --- | --- |
| 全局 | Ctrl/⌘+N | 新增收藏 |
| 全局 | Ctrl/⌘+Shift+V | 批量粘贴链接 |
| 全局 | Ctrl/⌘+Shift+E | 导出 JSON |
| 全局 | Ctrl/⌘+, | 设置 |
| 全局 | Ctrl/⌘+F | 搜索收藏 |
| 全局 | Ctrl/⌘+Z | 撤销上一步操作 |
| 全局 | Ctrl/⌘+K | 命令面板 |
| 全局 | Ctrl/⌘+1、Ctrl/⌘+2 | 卡片 / 列表视图 |
| 全局 | Ctrl/⌘+B | 显示 / 隐藏侧栏 |
| 全局 | Ctrl/⌘+Shift+D | 切换深色模式 |
| 全局 | Ctrl/⌘+G | 知识图谱 |
| 全局 | Ctrl/⌘+Shift+S | 统计 |
| 全局 | Ctrl/⌘+J | 收藏助手 |
| 全局 | Ctrl/⌘+Shift+Y | 立即同步 |
| 全局 | Ctrl/⌘+/ | 打开快捷键列表 |
| 列表 | ↑ / ↓ | 上下移动当前项；搜索框中 ↓ 选择并聚焦第一条 |
| 列表 | Shift+↑ / Shift+↓ | 按选择锚点扩展多选 |
| 列表 | Enter | 在浏览器打开当前项并记录访问 |
| 列表 | Space | 切换当前项预览 |
| 列表 | Delete；macOS Backspace | 删除所选项或当前项；回收站中确认后永久删除 |
| 列表 | S | 切换当前项或所选项星标 |
| 列表 | F2 | 重命名收藏；焦点在分类时重命名分类 |
| 列表 | Ctrl/⌘+A | 选择当前筛选结果 |
| 列表 | Esc | 清除多选；否则收起预览 |
| 列表 | Shift+F10 / ContextMenu | 打开当前项上下文菜单 |

- 列表键操作跳过输入框、文本编辑区、下拉选择等可编辑目标，也跳过按钮、链接、菜单项、标签页、复选框、滑块、分隔线、选项和侧栏控件；有可见 Modal 或打开的 Dropdown 时不分发列表操作。F2 在聚焦的分类项上仍可重命名分类。选中项仍可通过鼠标 / 键盘聚焦并打开；删除后按原列表顺序选中下一项。
- 收藏右键菜单提供预览、浏览器打开、复制链接、星标、置顶、已读状态、移动分类、加标签、重命名、快照、链接检查、重新富化与移入回收站。分类菜单保留重命名 / 新建子分类 / 新建同级 / 删除；标签右键支持重命名与确认删除。重命名标签时会合并已存在的同名标签并刷新关联收藏的 FTS。
- 含输入框的确认弹窗统一通过 `components/promptInput.tsx` 创建；组件在挂载和对话框开场动画后聚焦输入框，重命名时选中已有文本，非空内容可按 Enter 提交，提交失败或输入为空时弹窗保持打开。粘贴导入、分类、智能目录和新增收藏等普通弹窗打开后聚焦首个输入框。
- 相关源码：`renderer/src/shortcuts.ts`、`renderer/src/selection.ts`、`renderer/src/App.tsx`、`renderer/src/components/{promptInput,BookmarkItemParts,BookmarkPanel,BookmarkTable,Sidebar,ListToolbar,SettingsView,PasteImportModal,SmartFolderModal,AddBookmarkModal}.tsx`、`main/{menu,db,index}.ts`、`preload/index.ts`。测试：`test/shortcuts.test.ts`、`test/library.test.ts`、`test/menu.test.ts`。

### 独立应用视图（#15）

- 应用视图由 store 的 `appView` 管理：`library`、`graph`、`stats`、`settings`；列表/卡片偏好仍由原 `view` 管理，设置分组由 `settingsTab` 管理。图谱、统计、设置可从侧栏固定底部、标题栏按钮及应用菜单进入，命令面板也提供图谱、统计、设置入口；设置快捷键命令直接打开快捷键分组。
- 独立视图共用 `ViewHeader`，支持返回收藏与 Esc。收藏列表显示时持续记录滚动位置；进入其他视图时工作区保持挂载并隐藏，返回时恢复列表滚动位置并重新聚焦当前选择。选择某个图谱节点或统计收藏会先更新选择，再返回收藏列表。点击侧栏库导航也会返回 `library`。
- 首次启动 `OnboardingModal` 仍是模态窗口。`SettingsView` 使用侧栏式分组导航；`GraphView` 通过 `ResizeObserver` 更新画布尺寸。
- 相关源码：`renderer/src/store.ts`、`renderer/src/App.tsx`、`renderer/src/components/{ViewHeader,SettingsView,GraphView,StatsView,Sidebar,CommandPalette,OnboardingModal}.tsx`、`renderer/src/styles.css`、`renderer/src/i18n.tsx`。测试：`test/store.test.ts`。
