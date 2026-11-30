# 0.4.3：续三轮主线可用性迭代

起点：`feat/open-source-edition` @ `26d5937f9c556c882a3cfffa0708ed10f002f7f8`（0.4.2）。未重置既有开源与安全成果，未恢复注册码，未改用户数据。版本因实质可用性修复升至 **0.4.3**。

## 第 1 轮：合并重复不再丢掉笔记，也不误伤不同端口

- 目标：用户用「合并重复」整理历史重复收藏时，主线应保住已写的笔记、标签和星标，并且不要把不同端口的页面合成一条。
- 发现：`normalizeForDup` 只用 `hostname + pathname`，`https://a.test:8443/x` 与 `https://a.test/x` 会被当成重复。`mergeDuplicates` 按创建时间保留最早一条并软删除其余，不迁移笔记/标签/星标；0.4.2 已能阻止新的尾斜杠重复，但历史重复行仍要靠这个工具清理，清空记录会被留下。合并结果也没有进入 0.4.2 的软删除撤销。
- 变更：`apps/desktop/src/main/db.ts`、`apps/desktop/src/renderer/src/App.tsx`、`apps/desktop/src/renderer/src/store.ts`、`apps/desktop/src/renderer/src/i18n.tsx`、`apps/desktop/test/usability-rounds.test.ts`、`apps/desktop/test/store.test.ts`。
- 做法：规范化键保留非默认端口；每组保留笔记/星标/置顶/标签更完整的一条，并把其余条目的笔记、标签、分类、标题、描述、已读、访问次数并入；整组在同一事务中软删除其余项；返回 `trashedIds`，界面提供约 6 秒撤销。
- 测试：见文末命令。本轮用例覆盖端口不被误合并、历史斜杠与 query 变体合并后笔记和标签仍在、撤销可恢复被移入回收站的条目。
- 限制：合并仍忽略协议、query 与 fragment（这是「合并重复」的既有规则，不是采集去重）。撤销会恢复被移走的重复项，保留行上已合并的笔记不会自动拆回。

## 第 2 轮：域名筛选跟上输入节奏

- 目标：整理/查找时改域名过滤不应像 0.4.2 之前的关键字搜索那样每个按键都打 IPC、清多选。
- 发现：0.4.2 已为关键字搜索加了 300ms 防抖，并在记录中写明「筛选条件里的域名输入仍是逐字查询」。`ListToolbar` 域名框仍直接 `setQuery({ domain })`。
- 变更：`apps/desktop/src/renderer/src/components/ListToolbar.tsx`。
- 做法：复用 `createDebounced`：输入防抖 300ms，回车 flush，清空取消防抖并立即查询；外部清掉域名 chip 时输入框同步。
- 测试：沿用 R2 防抖单测（最后一次输入、flush/cancel），本轮是同一辅助函数接到域名框。未把静态检查说成 GUI 已验收。
- 限制：状态和日期筛选仍是一次选择即查询（不是逐字输入）。撤销仍只覆盖最近一批软删除（含本轮合并产生的那一批）。

## 第 3 轮：引用复制带上正在写的笔记

- 目标：阅读预览里「复制引用与笔记」应复用用户眼前的笔记，而不是只复制已经写入数据库的旧稿。
- 发现：`bookmarkMarkdown` 使用 store 里的已保存 `selected.notes`。笔记自动保存约 700ms，用户刚写完就复制引用时，会得到不含新摘录的 Markdown，看起来像引用复用失效。助手面板的「复制引用」同样只读已保存字段。
- 变更：`apps/desktop/src/renderer/src/note-draft.ts`、`components/NoteEditor.tsx`、`components/WebPreview.tsx`、`components/AIPanel.tsx`、`apps/desktop/test/usability-rounds.test.ts`。自动保存/CAS 逻辑不改写。
- 做法：登记当前打开的 `NoteDraft`；复制引用时优先用草稿正文，卸载后回退到已保存笔记。文案改为「当前笔记」。
- 测试：注册草稿、编辑未保存文本后引用包含新摘录且不含旧稿；注销后回退已保存内容。阅读模式、剪贴板权限和 Windows 安装仍需人工 GUI 验收，本轮未做。

## 回归命令与结果

在 `/workspace/zhizang-open-source`、Node 24 下实际执行（上海时间 2026-11-30）。R3 单测第一次使用了不会把写入后的笔记返回的 mock，`NoteDraft.flush` 的 CAS 循环无法结束，进程空转，不以那次中断计为通过。修正 mock 后再跑全部通过。

- `pnpm --filter @zhicang/shared build`：成功
- `pnpm lint`：成功，max-warnings 0
- `pnpm typecheck`：portal/backend/desktop 成功（AIPanel 引用对象无 `notes` 字段曾导致一次类型错误，已改为 `draftNotesFor(id, '')` 后再跑通过）
- `pnpm --filter @zhicang/desktop test`：86/86 通过，约 9.3s，含本轮合并/端口、引用草稿用例，以及既有主线 SQLite/笔记/搜索/备份/MCP 测试
- `pnpm test:edition`：4/4；`pnpm test:packaging`：7/7；`pnpm test:security`：5/5；`pnpm test:tooling`：2/2
- `pnpm --filter @zhicang/backend test`：4/4
- `pnpm test:backend:e2e`：真实 Electron/SQLite 双端 ↔ Nest/SQL.js HTTP，5000+ 分页、墓碑、账号隔离与重启持久化通过
- `pnpm --filter @zhicang/desktop build`：electron-vite 成功（编译，不是安装包或 GUI 验收）

## 未测项

- Windows / macOS 安装、卸载、签名、SmartScreen 与人工 GUI
- 真实外部网站预览、真实 AI、浏览器扩展 GUI、系统剪贴板交互
- 多设备同步时钟冲突的人工场景
