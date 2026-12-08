# zhizang

**English** · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

Zhizang (智藏): a desktop app for local knowledge and bookmark management

**Latest release:** [v0.4.3-preview.1](https://github.com/gatesenman/zhizang/releases/tag/v0.4.3-preview.1) (pre-release)

Zhizang (智藏): a desktop app for local knowledge and bookmark management

## Screenshots

![Workbench and local page preview](docs/screenshots/工作台与本机网页预览-验收截图.webp)

*Workbench and local page preview*

![Workbench and notes](docs/screenshots/mainline-0.3.0/主线验收-工作台与笔记.webp)

*Workbench and notes*

![Dark layout](docs/layout-polish/screenshots/暗色布局.webp)

*Dark layout*

![Full-width list](docs/layout-polish/screenshots/全宽列表.webp)

*Full-width list*

![Settings and data directory](docs/screenshots/设置与数据目录-0.2验收.webp)

*Settings and data directory*

![First-run wizard](docs/screenshots/首次运行向导-0.2验收.webp)

*First-run wizard*

## Features

- **Bookmark management**: list and card views, FTS5 full-text search, a category tree, colored tags, star / read-later / pin, a recycle bin, drag-and-drop filing, batch actions, a context menu, and a command palette (Ctrl+K).
- **AI features**: automatic capture of title / description / icon; AI-generated descriptions, tags, and categories (OpenAI-compatible, with DeepSeek / Tongyi / Zhipu presets, and support for a custom key); a right-hand AI panel for natural-language search (falls back to keyword search when there is no key).
- **Archive / import**: a full static archive of a site (body text plus images inlined as data URIs, readable offline), bulk paste of links to import, HTML / JSON / CSV / YAML import and export, dead-link detection, duplicate detection and merge, smart folders, and a visit-statistics heatmap.
- **Commercial features**: activation-code licensing with device binding and an offline grace period, cloud sync, a paid portal for buying codes online, and a configurable backend (payment / email / login-channel policies are pluggable).
- ---

## Requirements

See `.env.example`. Key items:

| Variable | Description |
| --- | --- |
| `PORT` | Backend port (default 3001) |
| `DATABASE_URL` | Postgres connection string; if unset, SQLite is used |
| `JWT_SECRET` | Auth secret; must be changed in production |
| `LICENSE_PRIVATE_KEY_PATH` / `LICENSE_PUBLIC_KEY_PATH` | Paths to the RS256 license keys |
| `PORTAL_URL` / `PUBLIC_BASE_URL` | Public addresses |
| `NEXT_PUBLIC_API_BASE` | Address the portal uses to reach the backend (injected at build time) |

If payment / email channels are left empty, a local mock / console path is used so you can walk through the flow first and fill in credentials later.

## Installation

```bash
pnpm install
cp .env.example .env   # edit as needed
```

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Please report security issues privately as described in [SECURITY.md](SECURITY.md), and follow [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) when participating.

## Security

Please report vulnerabilities privately via [GitHub Security Advisories](https://github.com/gatesenman/zhizang/security/advisories/new). Do not open public issues for security reports. See [SECURITY.md](SECURITY.md).

## License

This project is licensed under the MIT license. See the [LICENSE](LICENSE) file for details.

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

