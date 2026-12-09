# 05 · AI 富化与 AI 面板

AI 相关逻辑集中在主进程 `apps/desktop/src/main/enrich.ts`，渲染层 `AIPanel.tsx` 负责自然语言检索 UI。

## 抓取与富化流水线

```mermaid
sequenceDiagram
  participant R as 渲染层
  participant M as 主进程 index.ts
  participant E as enrich.ts
  participant DB as SQLite
  participant G as graph.ts
  participant C as auto-classify.ts
  participant LLM as 大模型(OpenAI兼容)

  R->>M: bookmarks.create(url)
  M->>DB: 写入 (ai_state=pending)
  M-->>R: 返回 id（立即，不卡界面）
  M->>E: fetchSiteMeta(url)
  E-->>M: title / description / favicon / image / excerpt
  M->>DB: 更新 meta
  alt 已配置 LLM Key 且启用
    M->>E: aiEnrich(meta, 标签词典)
    E->>LLM: chat/completions（要求 JSON）
    LLM-->>E: {description, tags, suggestedCategory}
    E-->>M: 结构化结果
    M->>DB: 更新富化结果, ai_state=done
  else 未启用或无 Key
    M->>DB: ai_state=skipped（仅保留抓取结果）
    M->>M: 检查本地整理开关、未删除和 local_classified_at
    M->>G: categoryVotes(input, id)
    G-->>M: 手工分类邻居的相似度投票
    M->>C: classify(input, categories, rules, votes)
    C-->>M: categoryId / tags
    M->>DB: 事务写入自动来源并更新 FTS
  end
  M-->>R: emit bookmarks:changed
```

### 无 AI Key 的本地自动整理（#20）

AI 未启用或未配置 Key 时，主进程在元数据抓取后以本地规则和 TF-IDF 相似分类为新收藏补充分类与标签；抓取失败时仍可用已有标题、描述和 URL 整理。此路径要求收藏未删除、`local_classify_enabled` 未关闭且 `local_classified_at` 为空。`ai_state` 仍为 `skipped`；已配置 AI 的富化分支不变。

分类规则位于 `main/auto-classify.ts`，不依赖 Electron / 数据库。默认内置技术站点域名与关键词规则，用户规则存入 `settings.local_rules` 并在设置 →「自动整理」编辑。关键词规则和分类名称回退仅匹配标题、描述、URL 路径/查询，不扫描正文摘录；`categoryVotes()` 则继续使用 `graph.ts` 的完整词法文档文本（含正文摘要）。分类优先级为域名规则、关键词、相似分类投票、文本中的分类名称。投票排除自动分类邻居，专用索引缓存最多 30 秒，避免批量导入期间反复拟合。

自动写入仅填充空分类并只插入缺失标签；已有手动分类和标签不会被覆盖。SQLite 通过 `auto_category`、`local_classified_at`、`bookmark_tags.source` 保留本地来源；用户可从预览或批量菜单接受结果，或撤回自动分类与自动标签。显式 `classify.run(ids?)` 可重跑指定收藏，不受 `local_classified_at` 限制，但仍不会改写非空分类。

### 抓取失败、失效链接与自动重试（#23）

抓取状态与 AI 富化状态分开记录：HTTP 非成功响应由 `HttpStatusError` 标记；网络错误按离线、DNS、超时、拒绝连接、TLS 和一般网络错误归类。抓取失败会持久化到本地 `fetch_state/fetch_error`，按 1 分钟、5 分钟、30 分钟、2 小时、12 小时退避，最多重试 5 次（含初次共 6 次尝试）；离线失败不计次数，联网恢复后重新排队。404/410 同时标记为失效链接。

抓取失败仍会按现有配置设置 `ai_state` 并允许无 AI 的本地自动整理，但不会发送 AI 富化失败提示；只有 AI 阶段错误仍使用原有提示。成功抓取会记录状态、HTTP 状态及有意义的最终跳转地址。`checkLink()` 返回 `{ status, finalUrl, error? }`，`findArchiveSnapshot(url)` 查询 Wayback 可用存档，UI 可在「需要处理」中批量重试或替换 URL。

### 队列暂停与后台活动（#24）

`TaskQueue.pause()` 阻止开始新的富化任务，已经运行的任务会完成；`resume()` 继续排队任务，`pending` 仍包含排队与运行中的任务。导入期间状态栏显示已完成/总数，暂停时显示剩余数；队列清空后本批总数归零。

后台活动记录最近的抓取失败码与 AI 富化错误，可从活动面板定位收藏并重试。抓取失败记录不弹 toast，避免定时重试期间重复打扰；AI 错误保留原有 toast。抓取成功和 AI 成功分别移除同一收藏对应的错误活动。同步活动错误由同步状态生命周期维护，直到后续成功同步。

`fetchSiteMeta()` 返回解析后的元数据、HTTP `status` 与 `finalUrl`，并在响应非成功时抛出 `HttpStatusError`；相对元数据 URL 以最终跳转地址为基准。真实 Electron 检查发现 `net.fetch` 的 `Response.url` 未反映跳转目标，且 `redirect: 'manual'` 会取消请求；因此页面抓取和链接检查改用 Electron `net.request`，在 `redirect` 事件中显式跟随并记录最终地址。

### enrich.ts 导出函数

| 函数 | 作用 |
| --- | --- |
| `fetchSiteMeta(url)` | 使用 Electron `net.request` 跟随重定向后抓取页面，用 cheerio 解析标题 / 描述 / favicon / og:image / 正文摘要，并返回 HTTP 状态与最终 URL；非成功状态抛 `HttpStatusError` |
| `checkLink(url)` | 使用 Electron `net.request` 跟随重定向并返回 `{ status, finalUrl, error? }`；HEAD 不被支持回退 GET 时拿到状态码即取消响应体 |
| `findArchiveSnapshot(url)` | 查询 Wayback 可用存档并返回 HTTPS 地址；失败时返回 `null` |
| `fetchReadable(url)` | 抓取可读正文（阅读模式） |
| `fetchArchive(url, ...)` | 完整静态化存档：内联样式与图片为 data URI，断网可读 |
| `readTextCapped(res, maxBytes)` | 流式读取响应体，最多 5MB 即停止并取消连接；`fetchSiteMeta` / `fetchReadable` 用它替代 `res.text()`，防止超大页面占满主进程内存 |
| `aiChat(messages, cfg)` | 通用 LLM 对话封装（OpenAI 兼容 `chat/completions`） |
| `aiEnrich(meta, dict, cfg)` | 让 LLM 输出结构化 `{description, tags, suggestedCategory}` |

> HTML 解析使用 `cheerio/slim`（不含网络抓取的 undici 依赖），以避免打包后引入实验性 `node:sqlite` 依赖导致启动崩溃。详见 [wiki/10](./10-Build-And-Release.md)。

### 网络请求统一走 Electron `net.fetch`（代理 / 证书可靠性）

主进程所有对外请求都封装为统一的 `netFetch`，底层调用 Electron 的 `net.fetch`（Chromium 网络栈），而非 Node 自带的 `undici` fetch。该封装集中在 `main/net-fetch.ts`，由各模块共享导入：

```ts
// main/net-fetch.ts
import { net } from 'electron';
export const netFetch: typeof fetch = (input, init) => net.fetch(input, init) as Promise<Response>;
```

覆盖范围（4 个主进程文件）：

| 文件 | 对外请求 |
| --- | --- |
| `enrich.ts` | 站点抓取、链接探活、正文抓取、图片转 data URI、LLM `chat/completions` 与 `embeddings` |
| `sync.ts` | 云同步 `POST /sync` |
| `license.ts` | 激活 `POST /license/activate` |
| `graph.ts` | API 嵌入 `POST /embeddings`（知识图谱构建向量） |

原因：Node 默认 fetch（undici）**不复用系统代理、不读取操作系统证书库**，在企业代理 / 自签证书 / 部分网络环境下常报 `fetch failed`，表现为「新增收藏富化失败」「favicon 抓不到」「云同步 / 激活失败」。Electron `net.fetch` 走 Chromium 网络栈，自动复用系统代理与 OS 证书，与右侧 webview 行为一致，因此可靠。`net.fetch` 须在 app ready 后调用——富化 / 同步 / 激活 / 向量均发生在运行期，满足条件。

> favicon 还在**渲染层**做了逐级回退（富化得到的 → 站点 `/favicon.ico` → 公共 favicon 服务 → 首字母占位），即使后台抓取失败也能显示图标。详见 [wiki/03](./03-Desktop-App.md)。

## LLM 配置（自定义 KEY）

配置结构 `LlmConfig`（存于本地 `settings` 表，UI 在 `SettingsView.tsx`）：

```ts
{ provider, baseUrl, apiKey, model, temperature, concurrency, enabled }
```

预置 `LLM_PRESETS`（一键切换，均走 OpenAI 兼容协议）：

| provider | baseUrl | model |
| --- | --- | --- |
| openai | https://api.openai.com/v1 | gpt-4o-mini |
| deepseek | https://api.deepseek.com/v1 | deepseek-chat |
| qwen | https://dashscope.aliyuncs.com/compatible-mode/v1 | qwen-plus |
| zhipu | https://open.bigmodel.cn/api/paas/v4 | glm-4-flash |
| custom | （自填） | （自填） |

- **出厂默认 LLM = DeepSeek**：主进程 `index.ts` 的 `DEFAULT_LLM` 为 `{ provider: 'deepseek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' }`，用户未配置时即采用该预设（仍需自填 `apiKey` 才会启用富化）。
- `concurrency` 控制富化队列并发，避免大数据量阻塞。
- `enabled=false` 或无 `apiKey` 时，AI 富化降级为「仅抓取 meta」，并可继续触发本地自动整理；AI 面板降级为本地关键词检索。

## AI 面板（自然语言检索）

- 渲染层 `AIPanel.tsx` → `window.api.ai.ask(question)` → 主进程。
- 有 Key：结合 FTS5 候选 + LLM 做语义检索 / 问答（「找我之前存的那个 rust 教程」）。
- 无 Key：直接走 FTS5 关键词检索，保证可用。
- `ai.status()` 返回当前是否启用 LLM，用于 UI 提示。

## 相关源码

- `apps/desktop/src/main/enrich.ts`
- `apps/desktop/src/main/{auto-classify,graph,db,index}.ts`
- `apps/desktop/src/renderer/src/components/AIPanel.tsx` / `SettingsView.tsx`
- `apps/desktop/test/auto-classify.test.ts` / `library.test.ts`
- `packages/shared/src/types.ts`（`LlmConfig` / `LLM_PRESETS` / `AiEnrichResult`）


## 2026-11 本地交付补充

`main/assistant.ts` 提供可测试的收藏检索/问答，中文问法归一化，无命中直接返回空引用，不用最近收藏补假命中。没有启用模型或 Key 时明确返回 keyword 模式。aiChat/aiEnrich 请求 30 秒超时，空内容/无效 JSON 算失败；自动标签合并保留已有手工标签。在线模型供应商本次未配置凭证、未实测。
