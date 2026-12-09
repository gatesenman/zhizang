# 00 · 项目概览

## 产品定位

智藏 ZhiCang 是一款**面向重度收藏夹用户的 AI 收藏管理桌面程序**，目标是「覆盖浏览器书签的全部能力，并用 AI 增强自动获取信息 / 分类 / 标签 / 描述」，**中/英双语界面（面向全球）**，跨 Windows / macOS / Linux。

产品自带完整商业化闭环：激活码授权 + 设备绑定 + 在线付费门户（Stripe/支付宝/微信真实支付，回调自动履约发码）+ 可配置后台 + 桌面端自动更新 + 合规页（隐私/EULA/退款），可直接作为售卖产品交付。

## 能力总览

| 领域 | 能力 |
| --- | --- |
| 桌面工作台 | 自绘标题栏 + 应用菜单、三栏可调整布局（记住窗口大小/位置）、卡片 / 紧凑表格双视图、浅色/深色/跟随系统主题、设置/图谱/统计独立视图、右键菜单与全键盘操作（Ctrl+K 命令面板、Ctrl+/ 快捷键列表）、系统托盘与全局快捷键（默认 Ctrl+Alt+S）快速收藏、拖入链接收藏 |
| 收藏管理 | FTS5 全文搜索、分类树、彩色标签、星标 / 稍后读 / 置顶、回收站（软删除）、拖拽归类、对全部筛选结果批量操作、虚拟滚动（2 万条无分页）、删除/移动/批量操作可撤销（Ctrl+Z，最多 20 步）；首启按角色（程序员/产品/设计/测试/方案顾问/通用）一键生成标准多级分类目录，或导入 YAML 分类树 |
| 链接健康与后台状态 | 抓取失败按退避自动重试、"需要处理"视图集中处理失败/失效/重定向链接（批量重试、换 Web Archive、用跳转后地址）；状态栏显示富化（可暂停）/探活/同步进度，后台活动面板列出错误并可重试 |
| AI 能力 | 自动抓取标题/描述/图标、AI 生成描述/标签/分类（OpenAI 兼容，**出厂默认 DeepSeek**，预置通义/智谱/OpenAI，支持自定义 KEY）、右侧 AI 面板自然语言检索（无 Key 降级关键词检索）；无 Key 时按内置站点规则 / 自定义规则 / 相似收藏本地自动分类与打标签，结果带“自动”标记可接受或撤回 |
| 知识图谱 | 本地知识图谱（类 Obsidian，力导向图：收藏=节点，分类/标签/语义相似=边，节点显示标题、按分类或域名着色、悬浮高亮相邻节点、点节点开收藏或筛选）+ 语义检索（一句话高亮命中收藏）。嵌入向量来源可选：本地模型（transformers.js 在线安装、之后离线）/ API `/embeddings` / TF-IDF 兜底，默认本地，全部本地存储不上传 |
| 存档 / 导入 | 网站完整静态化存档（正文+图片内联 data URI，断网可读）、批量粘贴链接导入、HTML/JSON/CSV/YAML 导入导出、失效链接检测、重复检测合并、智能文件夹、访问统计热力图 |
| 商业化 | 激活码授权 + 设备绑定 + 离线宽限、云同步、付费门户在线购码、可配置后台（支付/邮件/登录渠道策略可插拔）；**支付 Stripe + 支付宝(RSA2) + 微信支付v3 真实实现 + 配置化，webhook/notify 回调签名校验 + 幂等履约自动发码发邮件**；门户合规页（隐私政策/EULA/退款） |
| 桌面更新 | **electron-updater 自动更新**（GitHub Releases 渠道，静默下载 + 重启安装，更新弹窗中/英本地化） |
| 国际化 | **中/英双语**（桌面渲染层 + 主进程更新弹窗 + 门户公共页），一键切换、随系统语言自动探测 |
| 安全加固 | 后端 helmet 安全头 + 全局限流（throttler）；本地桥接服务 token 鉴权 + Origin/Host 校验 |
| 集成 | 浏览器插件（Chrome MV3 / Firefox，桥接携带访问令牌）、MCP server（Claude Desktop / Cursor，`ZHICANG_BRIDGE_TOKEN`） |

## 技术栈

| 模块 | 选型 |
| --- | --- |
| 桌面端 | Electron 31 + React 18 + TypeScript + Ant Design 5 + Vite（electron-vite）+ better-sqlite3（SQLite + FTS5） |
| 后端 | NestJS 10 + TypeORM 0.3 + PostgreSQL（未配 `DATABASE_URL` 时回退 SQLite）+ RS256 许可证签发 |
| 门户 | Next.js 14（App Router）+ React 18 |
| 插件 | 原生 JS，Chrome MV3 / Firefox MV2，webextension-polyfill |
| MCP | Node + `@modelcontextprotocol/sdk`（stdio 传输） |
| 工程 | pnpm monorepo（workspace）、共享类型包 `@zhicang/shared` |

## 仓库结构

```
marktree/
├── apps/
│   ├── desktop/      # 桌面端（Electron）       —— 见 wiki/03
│   ├── backend/      # 后端（NestJS）            —— 见 wiki/06
│   ├── portal/       # 付费门户（Next.js）       —— 见 wiki/07
│   ├── extension/    # 浏览器插件（Chrome/FF）   —— 见 wiki/08
│   └── mcp/          # MCP server（stdio）       —— 见 wiki/09
├── packages/shared/  # 共享领域类型 + 许可证验签 —— 见 wiki/04
├── keys/             # 许可证 RS256 密钥（勿入库）
├── scripts/          # 运行 / 部署脚本
├── docs/PRODUCT_PLAN.md  # 产品规划文档
├── docker-compose.yml
└── .env.example
```

## 相关源码

- `README.md`、`README.*.md` — 项目根说明（多语言），截图见 `docs/screenshots/v1.0/`
- `docs/PRODUCT_PLAN.md` — 完整产品 / 技术规划
- `pnpm-workspace.yaml`、`package.json` — monorepo 工作区与脚本入口
