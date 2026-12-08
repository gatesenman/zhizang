# 智藏 ZhiCang · AI 驱动的收藏夹管理桌面程序

[English](README.md) · **简体中文** · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

> **2026-11 · 0.3.0 主线优化交付**：收藏→整理→找回→阅读→复用已实现并经隔离Linux桌面/真Chrome扩展验收，63项测试及真实本地模型链路有证据。Windows Setup/Portable与源码/扩展采用0.3.0新文件名；安装器另提供四分卷+校验CMD。先看 [Windows使用说明](./Windows使用说明.md)、[主线优化与验收说明](./主线优化与验收说明.md)、[源码运行说明](./交付说明.md)。未签名、Windows实机及线上商业服务未验收。

**最新发行版:** [v0.4.3-preview.1](https://github.com/gatesenman/zhizang/releases/tag/v0.4.3-preview.1) (预发布)

> **2026-11 · 0.3.0 主线优化交付**：收藏→整理→找回→阅读→复用已实现并经隔离Linux桌面/真Chrome扩展验收，63项测试及真实本地模型链路有证据。Windows Setup/Portable与源码/扩展采用0.3.0新文件名；安装器另提供四分卷+校验CMD。先看 [Windows使用说明](./Windows使用说明.md)、[主线优化与验收说明](./主线优化与验收说明.md)、[源码运行说明](./交付说明.md)。未签名、Windows实机及线上商业服务未验收。

## 界面截图

![工作台与本机网页预览](docs/screenshots/工作台与本机网页预览-验收截图.webp)

*工作台与本机网页预览*

![工作台与笔记](docs/screenshots/mainline-0.3.0/主线验收-工作台与笔记.webp)

*工作台与笔记*

![暗色布局](docs/layout-polish/screenshots/暗色布局.webp)

*暗色布局*

![全宽列表](docs/layout-polish/screenshots/全宽列表.webp)

*全宽列表*

![设置与数据目录](docs/screenshots/设置与数据目录-0.2验收.webp)

*设置与数据目录*

![首次运行向导](docs/screenshots/首次运行向导-0.2验收.webp)

*首次运行向导*

## 功能特性

- **收藏管理**：列表/卡片双视图、FTS5 全文搜索、分类树、彩色标签、星标/稍后读/置顶、回收站、拖拽归类、批量操作、右键菜单、命令面板（Ctrl+K）。
- **AI 能力**：自动抓取标题/描述/图标、AI 自动生成描述/标签/分类（OpenAI 兼容，预置 DeepSeek/通义/智谱，支持自定义 KEY），右侧 AI 面板自然语言检索（无 Key 降级关键词检索）。
- **存档/导入**：网站完整静态化存档（正文 + 图片内联 data URI，断网可读）、批量粘贴链接导入、HTML/JSON/CSV/YAML 导入导出、失效链接检测、重复检测合并、智能文件夹、访问统计热力图。
- **商业化**：激活码授权 + 设备绑定 + 离线宽限、云同步、付费门户在线购码、可配置后台（支付/邮件/登录渠道策略可插拔）。
- ---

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

## 版权说明

Copyright © 2026 gaosichun540（ken · https://x.com/gaosichun540）

