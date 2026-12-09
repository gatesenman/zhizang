# 04 · 数据模型

数据模型分三处：桌面端本地 SQLite（收藏主数据）、后端 PostgreSQL/SQLite（授权与商业化）、共享类型包（领域类型与契约）。

## 桌面端 SQLite（`apps/desktop/src/main/db.ts`）

本地库位于 Electron `userData/zhicang.db`，开启 WAL 与外键。迁移函数 `migrate()` 用 `CREATE TABLE IF NOT EXISTS` + `addColumnIfMissing` 做平滑增量升级。

```mermaid
erDiagram
  categories ||--o{ bookmarks : "category_id"
  bookmarks ||--o{ bookmark_tags : ""
  tags ||--o{ bookmark_tags : ""
  bookmarks ||--o| snapshots : "bookmark_id"
  bookmarks ||--o{ visits : "bookmark_id"

  bookmarks {
    int id PK
    text url
    text url_hash UK
    text title
    int category_id FK
    text status
    text ai_state
    int favorite
    int pinned
    text read_state
    int deleted_at
    int snapshot
    int auto_category
    int local_classified_at
    text fetch_state
    text fetch_error
    int fetch_attempts
    int next_fetch_at
    text final_url
    text original_url
    int created_at
  }
  categories {
    int id PK
    int parent_id
    text name
    int is_system
    int sort
  }
  tags {
    int id PK
    text name UK
    text color
    int is_active
  }
  bookmark_tags {
    int bookmark_id FK
    int tag_id FK
    text source
  }
  smart_folders {
    int id PK
    text name
    text rule
  }
  visits {
    int id PK
    int bookmark_id
    int visited_at
  }
  snapshots {
    int bookmark_id PK
    text content
    int saved_at
  }
  settings {
    text key PK
    text value
  }
  embeddings {
    int bookmark_id PK
    text model
    int dim
    blob vec
    int updated_at
  }
```

### 关键表说明

- **bookmarks**：核心表。`url_hash` 唯一（去重）；软删除用 `deleted_at`；`ai_state` ∈ `pending/processing/done/failed/skipped`；`status` ∈ `active/dead/archived`；星标/置顶/已读/备注/访问计数/排序等均为后续增量列。`auto_category=1` 表示分类由本地整理设置且尚未确认；`local_classified_at` 记录分类器运行时间，后台自动路径只处理其值为 NULL 的收藏。
- **本地抓取状态**：`fetch_state` 为 `ok/failed`，并配套 `fetch_error`、`fetch_attempts`、`next_fetch_at`、`final_url` 与 `original_url`。`idx_bookmarks_fetch(fetch_state, next_fetch_at)` 支撑重试调度；这些列只在桌面本地维护，不加入 `SyncPushItem`。
- **bookmark_tags**：收藏与标签的关联表；`source` 为本地来源标记（`user` / `auto`）。自动整理使用插入忽略，不替换既有用户标签；接受后改为 `user`，撤回只删除 `auto` 关联。
- **fts_bookmarks**：FTS5 虚拟表（`tokenize='unicode61'`），索引 `title/description/content_excerpt/url/tags`，支撑全文搜索；启动时若检测到旧的 `content=''` 外部内容表会重建为标准内容表以支持 DELETE/UPDATE。
- **smart_folders**：智能文件夹仅存规则（`rule` 为 JSON 的 `SmartFolderRule`），查询时动态过滤，不落实体关系。规则维度：关键词、标签（任一）、域名、分类、星标、已读状态、`status`（含 `dead` 失效链接）、`recentDays`（最近 N 天新增）、`hasAi`（是否已 AI 富化，对应 `ai_state='done'`）。
- **snapshots**：离线正文存档（图片内联 data URI 的完整 HTML）。
- **visits**：访问明细，用于统计热力图与「最常访问」。
- **settings**：键值表，存大模型配置、桥接端口、后端地址、设备盐、许可证 token、嵌入配置（key=`embedding`）、自动同步开关/间隔、首启引导标记（key=`onboarded`）、全局快速收藏快捷键（key=`quick_capture_shortcut`，空字符串表示停用）、关闭到托盘设置（key=`close_to_tray`，`'1'`/`'0'`）、本地规则 JSON（key=`local_rules`）及本地整理开关（key=`local_classify_enabled`，未设置时默认 `'1'`）。托盘的自动同步暂停状态仅驻留内存，不写入此表。
- **categories**：分类目录，支持多级（`parent_id` 自引用）。初始化仅种入唯一系统分类「未分类」；首次进入由 `OnboardingModal` 按角色调 `seedRolePreset()` 生成多级目录；`applyCategoryTree(nodes, parentId)` 递归落地分类树并保留层级（同名同父去重），供角色预设与 YAML 树导入复用。早期版本曾种入「稍后读 / 我的收藏」系统分类（与顶部导航语义重复），现由 `migrateLegacySystemCategories()` 幂等移除（其下收藏与子目录上提为未分类）。目录为纯粹分类树：支持新增下级 / 新增同级 / 重命名 / 删除，及**跨层级拖拽**（`moveCategory` 改父级 + `reorderCategories` 重排同级）。`deleteCategory(id)` 删除时把其下收藏与直接子目录**上提到上级**（顶级则归为未分类），不留悬空。点击目录时 `buildWhere()` 按 `categorySubtreeIds()` 展开为「自身 + 所有子孙」的 `category_id IN (...)`，与侧栏聚合计数一致。
- **embeddings**：知识图谱 / 语义检索的向量缓存。每条收藏一行，`vec` 为 `Float32Array` 序列化的小端 BLOB（`dim` 维），`model` 记录来源（如 `local:Xenova/bge-small-zh-v1.5`、`api:text-embedding-3-small`），随收藏删除级联清理。检索时按余弦相似度 Top-K。

### 索引与读写性能约定

- 连接参数：`journal_mode = WAL`、`synchronous = NORMAL`（WAL 下不会损坏库，仅断电可能丢最后一次提交）、`foreign_keys = ON`。
- 索引：`idx_bookmarks_list(deleted_at, pinned DESC, created_at DESC)` 让默认列表按索引顺序取一页；`idx_bookmark_tags_tag(tag_id)` 支撑标签筛选与计数；`idx_bookmarks_updated(updated_at)` 支撑增量同步；`idx_bookmarks_fetch(fetch_state, next_fetch_at)` 支撑抓取重试。均为 `CREATE INDEX IF NOT EXISTS`，老库启动时自动补建。
- 预编译语句：`db.ts` 内静态 SQL 统一走 `prep()` 缓存；占位符数量可变的动态 SQL 仍用 `db.prepare`，避免缓存无界增长。`initDb()` 重新打开库时清空缓存。
- 标签读取：列表、导出、`changedSince`、`listBookmarksForGraph`、`nextPendingBookmarks` 通过 `tagsByBookmark()` 每 500 条一次查询取回标签及自动来源，不再逐条查询。
- 标签维护：preload 的 `tags.rename(oldName, newName)` / `tags.remove(name)` 分别调用 `tags:rename` / `tags:delete`。`renameTag()` 修剪名称，在一个事务内重命名或将旧标签关联合并到已存在的新标签；`deleteTag()` 删除标签并级联清理关联。两者都会递增受影响收藏的 `updated_at` 并重建其 FTS 行；行为由 `test/library.test.ts` 覆盖。
- 全文索引：`updateBookmark` 仅在 `title / description / contentExcerpt / tags` 变化时重写 `fts_bookmarks` 行（`url` 不能经它修改；`notes` 不在全文索引内，由 LIKE 检索）；星标、已读、AI 状态、探活结果等更新不触碰索引。
- 批量写入：HTML / CSV 导入整批在一个事务内完成；`upsertEmbeddings()` 一批向量一个事务。
- `dataVersion()` 返回「库打开代次 + `total_changes()`」，任何写入都会变化，供只读缓存（如词法索引）判断是否过期。
- 自动整理的 `auto_category`、`local_classified_at` 与 `bookmark_tags.source` 都是本地元数据，不进入云同步载荷；标签名称仍作为普通标签值同步，新增关联默认为用户来源，已有本地关联保留来源。
- 基准：`pnpm --filter @zhicang/desktop bench`（`ZHICANG_BENCH_N` 调规模，默认 2 万条）。

## 共享类型（`packages/shared/src/types.ts`）

桌面端 / 后端 / 门户共用，保证契约一致。核心类型：

- `Bookmark` / `Category` / `Tag`：领域实体。`Bookmark.autoCategory` 与 `Bookmark.autoTags` 反映本地待确认的分类和自动标签；`fetchState` / `fetchError` / `fetchAttempts` / `nextFetchAt` / `finalUrl` / `originalUrl` 是本地抓取状态，均不属于 `SyncPushItem`。
- `BookmarkQuery`：统一查询条件（关键词、分类、标签、域名、状态、星标、已读、置顶、回收站、`needsAttention`、时间区间、`recentDays` 最近 N 天、`hasAi` 是否已富化、排序、分页及 `slim`）。`needsAttention` 只查未删除且抓取失败、链接失效或有跳转目标的收藏。`slim: true` 用于列表查询，在映射结果中省略 `contentExcerpt`；未设置时保留完整摘录。`buildWhere()`（`db.ts`）将 `recentDays` 转为 `created_at >= now - N*86400000`，`hasAi` 映射为 `ai_state ='done'` / `!='done'`。
- `BookmarkSort`：`created_desc | created_asc | title_asc | title_desc | visited_desc | visit_count_desc | manual`；标题排序按不区分大小写的顺序比较。
- `SmartFolder` / `SmartFolderRule`：智能文件夹规则（含 `status` / `recentDays` / `hasAi` 增量维度）。
- `StatsOverview` / `LinkCheckResult`：统计与探活结果。
- `SyncPushItem` / `SyncResponse`：云同步载荷（按 `urlHash` 唯一）。
- `LlmConfig` + `LLM_PRESETS`：大模型配置与预置（openai/deepseek/qwen/zhipu/custom）。
- `AiEnrichResult`：AI 富化结构化结果（description/tags/suggestedCategory）。
- `LicensePayload` / `LicenseStatus`：许可证负载与状态。
- `EmbeddingConfig` + `EMBEDDING_PRESETS`：嵌入配置（`mode` ∈ `lexical|local|api`、`localModel`、`apiModel`）与本地模型预置（BGE/E5/MiniLM）。
- `GraphNode` / `GraphLink` / `GraphData` / `GraphOptions`：知识图谱节点（收藏/分类/标签）、边（category/tag/semantic）、整图与构图选项（启用哪些边、语义近邻数 K、阈值、是否含枢纽节点）。收藏节点可带 `domain`（去除前缀 `www.` 的主机名；URL 无效时为空字符串）和 `tags`（标签名数组），供图谱分组、着色与悬浮信息展示。
- `SemanticHit`：语义检索命中项（`{ id, score }`）。
- `CategoryNode` / `RolePreset` + `CATEGORY_ROLE_PRESETS`：首启分类目录预设。`CategoryNode` 为 `{ name, color?, children? }` 递归树；`RolePreset` 含 `id/label/desc/icon/tree`（`icon` 为字体图标标识字符串，渲染时映射为 Ant Design Icons，不再存 emoji）；`CATEGORY_ROLE_PRESETS` 预置 6 个角色（developer/pm/designer/qa/consultant/general）的多级目录模板。`db.ts` 的 `applyCategoryTree()` 落地树、`seedRolePreset(roleId)` 按角色生成；`importCategoriesYaml()` 将 YAML 归一为 `CategoryNode[]` 后同样经 `applyCategoryTree()` 导入，保留嵌套层级。

## 后端实体（`apps/backend/src/db/entities.ts`，TypeORM）

> 时间列类型按 `DATABASE_URL` 是否存在自动切换 timestamp / datetime，兼容 Postgres 与 SQLite。

| 实体 | 说明 |
| --- | --- |
| `User` | 邮箱唯一、密码哈希、角色（user/admin） |
| `ActivationCode` | 激活码：plan、有效天数、最大设备数、状态（unused/active/revoked）、绑定 email/orderId/备注 |
| `DeviceBinding` | 设备绑定：`(codeId, deviceId)` 唯一，记录激活设备 |
| `Setting` | 后台可配置项键值表（支付/邮件/登录渠道等） |
| `Product` | 售卖产品：名称、plan、价格（分）、币种、有效天数、最大设备数、上下架、排序 |
| `Order` | 订单：产品、email、金额、支付渠道、状态（pending/paid/failed/refunded）、关联激活码 |
| `TagDict` | 全局标签词典（后台维护，供 AI 富化对齐） |
| `SyncItem` | 云同步记录：`(email, urlHash)` 唯一，payload 为 JSON 的 `SyncPushItem`；`updatedAtMs`（客户端修改时间，LWW 比较）、`syncedAtMs`（服务端接收时间，拉取游标，索引 `(email, syncedAtMs)`） |

## 相关源码

- `apps/desktop/src/main/db.ts`、`apps/desktop/bench/library.bench.ts`（数据层基准）、`apps/desktop/test/optimization.test.ts`
- `apps/desktop/src/main/{auto-classify,graph}.ts`、`apps/desktop/test/{auto-classify,library}.test.ts`
- `packages/shared/src/types.ts`
- `apps/backend/src/db/entities.ts` / `data-source.ts`


## 2026-11 本地交付补充

该次补充未变更桌面表结构。queryBookmarks 保留 FTS，同时对中文子串、笔记、标签执行转义的字面 LIKE；用户 `%`/`_` 不作为通配符。系统未分类查询和计数包含 category_id IS NULL。目录遍历防环，移动目录不得指向自身或后代。purgeTrashedBookmarks 在事务中校验目标均在回收站后按 ID 删除，级联清理存档等关联。
