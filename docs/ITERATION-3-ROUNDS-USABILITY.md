# 0.4.2：三轮主线可用性迭代

起点：`feat/open-source-edition` @ `86cbcdedd9308228cdd055937e2ce1474c8a6cfc`。未重置既有开源与安全成果，未恢复注册码，未改用户数据。版本因实质可用性修复升至 **0.4.2**。

## 第 1 轮：收集 / 导入不再因书写差异变成重复收藏

- 目标：用户从网页、批量粘贴或书签文件收集同一篇文章时，主线应识别为已收藏，而不是再插一条几乎相同的记录。
- 发现：`hashUrl` 只统一协议和主机大小写，`https://a.test/x` 与 `https://a.test/x/`、`:443` 仍是不同收藏。`normalizeCaptureUrl` 注释写了避免斜杠重复，实现却原样返回输入。粘贴/桥接提取会把句末 `。`、`）` 等一并收进 URL，随后被 `createBookmark` 整条跳过，界面却可能先显示检测成功。HTML/CSV 在写入失败前就会建分类，无效行留下空文件夹。
- 变更：`packages/shared/src/urls.ts`（新）、`packages/shared/src/index.ts`、`apps/desktop/src/main/db.ts`、`apps/desktop/src/main/bridge.ts`、`apps/desktop/src/main/import-export.ts`、`apps/desktop/src/renderer/src/workflow.ts`、`apps/desktop/src/renderer/src/components/PasteImportModal.tsx`、`apps/desktop/test/usability-rounds.test.ts`。
- 做法：共享 `canonicalCaptureUrl` / `extractUrls`。新增 `url_key` 并迁移旧行；查找用 `url_hash OR url_key`。新收藏保存规范 URL。已有 `url_hash` 与同步协议不改写。导入建分类移入与 `createBookmark` 同一 try。
- 测试：见文末命令。本轮用例覆盖标点剥离、斜杠/端口去重、失败导入不留空分类、旧行重新打开后仍能用清理后的 URL 找到。
- 限制：查询串和 http/https 仍视为不同页面，可用「合并重复」（后者规则更宽，会忽略 query）。不会自动合并已经存在的历史重复行。

## 第 2 轮：搜索可跟上输入，删除可撤销，失败有提示

- 目标：整理/查找主线在实际操作里不卡、不丢反馈。
- 发现：搜索框每个按键都 `setQuery`，触发 IPC、清多选、复位分页。导入、导出、同步、链路检测和粘贴导入缺少统一的错误提示，失败可能只表现为 Promise 拒绝。批量/单条删除虽然进回收站，提示里不能立刻撤销。
- 变更：`apps/desktop/src/renderer/src/workflow.ts`、`App.tsx`、`store.ts`、`components/ListToolbar.tsx`、`components/BookmarkPanel.tsx`、`components/PasteImportModal.tsx`、`apps/desktop/test/store.test.ts`、`apps/desktop/test/usability-rounds.test.ts`。
- 做法：输入防抖 300ms，回车 flush，清除立即查询。store 记录最近一次软删除 id，提供 `undoLastTrash`；成功提示带撤销按钮，限时约 6 秒。导入/导出/同步/检测/合并重复捕获错误并 `message.error`。
- 测试：防抖只采用最后一次输入，可 flush/cancel；store 单测验证批量删除后可恢复一次，再撤销为 no-op。没有把静态检查说成 GUI 已验收。
- 限制：筛选条件里的域名输入仍是逐字查询（明确改关键字搜索）。撤销只覆盖最近一批软删除；永久删除仍需确认且不可用该按钮复活。

## 第 3 轮：阅读异常状态与笔记自动保存可见

- 目标：打开收藏后，笔记和失效预览不要“看起来像没了”。
- 发现：笔记默认折叠，已有内容或冲突/失败时，用户可能只看到标题状态，编辑区是收起的。预览对嵌入失败已有重试/外开/阅读模式，但对 `status=dead` 的收藏没有提前说明。
- 变更：`apps/desktop/src/renderer/src/components/NoteEditor.tsx`、`components/WebPreview.tsx`。自动保存/CAS 逻辑本身第 10 轮已覆盖，本轮只改可见性，不重写 NoteDraft。
- 做法：打开已有笔记时默认展开；`conflict` / `error` / 未保存文本时自动展开。失效链接在地址栏下给出横幅，不替换原有失败页和阅读模式。
- 测试：沿用已有 NoteDraft / 预览失败单测，并跑桌面全量与类型检查。阅读模式、webview 嵌入和 Windows 安装仍需人工 GUI 验收，本轮未做。

## 回归命令与结果

在 `/workspace/zhizang-open-source`、Node 24 下实际执行（上海时间 2026-11-30）。lint 曾因 `applyRemote` SQL 字符串引号失败一次，已修复后再跑，不以那次失败计为通过。首个采集用例曾暴露「句号后紧跟汉字时正则把 `。还有` 吃进 URL」，已收紧提取规则后重跑通过。

- `pnpm --filter @zhicang/shared build`：成功
- `pnpm lint`：成功，max-warnings 0
- `pnpm typecheck`：成功（portal/backend/desktop）
- `pnpm --filter @zhicang/desktop test`：84/84 通过，约 9.9s，含新增 R1 采集去重/导入、R2 防抖、store 撤销用例，以及既有主线 SQLite/笔记/搜索/备份/MCP 测试
- `pnpm test:edition`：4/4；`pnpm test:packaging`：7/7；`pnpm test:security`：5/5；`pnpm test:tooling`：2/2
- `pnpm --filter @zhicang/backend test`：4/4
- `pnpm test:backend:e2e`：真实 Electron/SQLite 双端 ↔ Nest/SQL.js HTTP，5000+ 分页、墓碑、账号隔离与重启持久化通过
- `pnpm --filter @zhicang/desktop build`：electron-vite 成功（编译，不是安装包或 GUI 验收）

## 未测项

- Windows / macOS 安装、卸载、签名、SmartScreen 与人工 GUI
- 真实外部网站预览、真实 AI、浏览器扩展 GUI
- 多设备同步时钟冲突的人工场景
