# 智藏 ZhiCang · AI 驱动的收藏夹管理桌面程序

[English](README.md) · **简体中文** · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

**最新发行版:** [v0.4.3-preview.1](https://github.com/gatesenman/zhizang/releases/tag/v0.4.3-preview.1) (预发布)

> **2026-11 · 0.3.0 主线优化交付**：收藏→整理→找回→阅读→复用已实现并经隔离Linux桌面/真Chrome扩展验收，63项测试及真实本地模型链路有证据。Windows Setup/Portable与源码/扩展采用0.3.0新文件名；安装器另提供四分卷+校验CMD。先看 [Windows使用说明](./Windows使用说明.md)、[主线优化与验收说明](./主线优化与验收说明.md)、[源码运行说明](./交付说明.md)。未签名、Windows实机及线上商业服务未验收。

## 界面截图

![工作台：分类树、紧凑表格与网页预览](docs/screenshots/v1.0/01-workbench-preview.webp)

*工作台：分类树、紧凑表格、网页预览，以及自动整理结果和笔记*

| | |
| --- | --- |
| ![卡片视图](docs/screenshots/v1.0/02-card-view.webp)<br>*卡片视图：封面图与无图占位* | ![表格视图](docs/screenshots/v1.0/03-table-view.webp)<br>*紧凑表格视图* |
| ![深色主题](docs/screenshots/v1.0/04-dark-theme.webp)<br>*深色主题* | ![知识图谱](docs/screenshots/v1.0/05-knowledge-graph.webp)<br>*知识图谱：节点标签与按分类着色* |
| ![需要处理](docs/screenshots/v1.0/06-needs-attention.webp)<br>*需要处理：抓取失败与失效链接* | ![后台活动](docs/screenshots/v1.0/07-activity-panel.webp)<br>*后台活动：富化、探活、同步* |
| ![设置](docs/screenshots/v1.0/08-settings.webp)<br>*设置* | ![首次运行向导](docs/screenshots/v1.0/09-first-run-wizard.webp)<br>*首次运行向导* |

## 功能特性

- **桌面工作台**：自绘标题栏与应用菜单；侧栏 / 列表 / 预览三栏可拖动调整，记住窗口大小和位置；卡片视图与紧凑表格视图；浅色、深色、跟随系统三种主题；设置、知识图谱、统计为独立视图。
- **右键菜单与键盘操作**：收藏、分类、标签都有右键菜单；方向键、Enter、Delete、F2、Shift+F10 等键盘操作，命令面板（Ctrl+K）和快捷键列表（Ctrl+/）。
- **收藏管理**：FTS5 全文搜索、分类树、彩色标签、星标 / 稍后读 / 置顶、回收站、拖拽归类、对全部筛选结果做批量操作。列表虚拟滚动，2 万条以上收藏无需分页。
- **撤销**：删除、移动、批量加标签、星标、已读状态等操作可在提示里点“撤销”或按 Ctrl+Z 撤销（最多 20 步）。
- **快速收藏**：系统托盘；全局快捷键（默认 Ctrl+Alt+S，可修改）收藏剪贴板里的链接；把链接拖到窗口上即可收藏；另有浏览器插件和 MCP server。
- **自动整理**：自动抓取标题 / 描述 / 图标 / 封面；AI 生成描述、标签和分类（OpenAI 兼容，预置 DeepSeek / 通义 / 智谱，支持自定义 KEY）。没有 API Key 时，按内置站点规则、自定义规则和相似收藏自动分类、打标签。自动结果带“自动”标记，可接受或撤回。
- **链接健康**：抓取失败后自动重试（1 分钟、5 分钟、30 分钟、2 小时、12 小时）；“需要处理”视图集中列出抓取失败、链接失效和已重定向的收藏，可批量重试、换成 Web Archive 存档链接、更新为跳转后的地址。
- **后台状态**：状态栏显示富化进度（可暂停 / 继续）、探活进度和同步错误；后台活动面板列出最近的错误，可逐条重试。
- **知识图谱与语义检索**：节点直接显示标题，按分类或域名着色，悬浮高亮相邻节点，点击打开收藏或按标签 / 分类筛选；向量来自本地模型、API 或 TF-IDF 兜底，全部本地存储。
- **存档 / 导入**：网页完整静态存档（断网可读）、批量粘贴链接导入、HTML / JSON / CSV / YAML 导入导出、重复检测合并、智能文件夹、访问统计热力图。
- **商业化**：激活码授权（设备绑定、离线宽限）、云同步、在线购码的付费门户、可配置后台（支付 / 邮件 / 登录渠道策略可插拔）。
- **质量保障**：单元测试，以及在 CI（xvfb）中驱动真实 Electron 窗口的 Playwright 冒烟测试。

## 运行环境

见 `.env.example`，关键项：

| 变量 | 说明 |
| --- | --- |
| `PORT` | 后端端口（默认 3001） |
| `DATABASE_URL` | Postgres 连接串；不设则用 SQLite |
| `JWT_SECRET` | 鉴权密钥，生产必须改 |
| `LICENSE_PRIVATE_KEY_PATH` / `LICENSE_PUBLIC_KEY_PATH` | 许可证 RS256 密钥路径 |
| `PORTAL_URL` / `PUBLIC_BASE_URL` | 对外地址 |
| `NEXT_PUBLIC_API_BASE` | 门户访问后端的地址（构建期注入） |

支付/邮件渠道留空即走本地 mock / console，便于先跑通流程，凭证后填。

## 安装

```bash
pnpm install
cp .env.example .env   # 按需修改
```

## 运行与测试桌面端

```bash
pnpm --filter @zhicang/shared build
pnpm dev:desktop                              # 开发模式

pnpm --filter @zhicang/desktop test           # 单元测试
pnpm --filter @zhicang/desktop build
pnpm --filter @zhicang/desktop test:e2e       # Playwright 桌面端冒烟测试
xvfb-run -a pnpm --filter @zhicang/desktop test:e2e   # 无头 Linux
```

## 贡献

欢迎通过 Issue 和 Pull Request 参与，详见 [CONTRIBUTING.md](CONTRIBUTING.md)。安全问题请按 [SECURITY.md](SECURITY.md) 私下报告。参与时请遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

## 安全

请通过 [GitHub Security Advisories](https://github.com/gatesenman/zhizang/security/advisories/new) 私下报告安全漏洞，不要在公开 Issue 中报告。详见 [SECURITY.md](SECURITY.md)。

## 许可证

本项目使用 MIT 许可证。详见 [LICENSE](LICENSE) 文件。

## 版本检查与更新

- **当前版本**：见本仓库 `package.json` / `VERSION` / 应用关于对话框中的版本号。
- **检查最新版**：打开 [GitHub Releases](https://github.com/gatesenman/zhizang/releases/latest)，或在桌面应用中使用 **帮助 → 检查更新…**（若提供）。
- **在线更新**：桌面安装版可从关于/帮助入口下载最新 Release 安装包并打开安装；库与 CLI 请使用对应包管理器或 `git pull` 后按文档重新安装。
- **命令行检查（可选）**：

```bash
curl -s https://api.github.com/repos/gatesenman/zhizang/releases/latest | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('tag_name'), d.get('html_url'))"
```
