# zhizang

**English** · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

Zhizang (智藏): a desktop app for local knowledge and bookmark management

**Latest release:** [v0.4.3-preview.1](https://github.com/gatesenman/zhizang/releases/tag/v0.4.3-preview.1) (pre-release)

## Screenshots

![Workspace: category tree, compact table and page preview](docs/screenshots/v1.0/01-workbench-preview.webp)

*Workspace: category tree, compact table and page preview with auto-organize result and notes*

| | |
| --- | --- |
| ![Card view](docs/screenshots/v1.0/02-card-view.webp)<br>*Card view with covers and placeholders* | ![Table view](docs/screenshots/v1.0/03-table-view.webp)<br>*Compact table view* |
| ![Dark theme](docs/screenshots/v1.0/04-dark-theme.webp)<br>*Dark theme* | ![Knowledge graph](docs/screenshots/v1.0/05-knowledge-graph.webp)<br>*Knowledge graph with labels and category colors* |
| ![Needs attention](docs/screenshots/v1.0/06-needs-attention.webp)<br>*Needs attention: failed and dead links* | ![Background activity](docs/screenshots/v1.0/07-activity-panel.webp)<br>*Background activity: enrichment, link check, sync* |
| ![Settings](docs/screenshots/v1.0/08-settings.webp)<br>*Settings* | ![First-run wizard](docs/screenshots/v1.0/09-first-run-wizard.webp)<br>*First-run wizard* |

## Features

- **Desktop workspace**: custom title bar with an application menu; three resizable panes (sidebar / list / preview) that remember window size and position; card view and compact table view; light, dark and follow-system themes; settings, knowledge graph and statistics as separate views.
- **Keyboard and context menus**: right-click menus on bookmarks, categories and tags; keyboard navigation (arrows, Enter, Delete, F2, Shift+F10), command palette (Ctrl+K) and a shortcut list (Ctrl+/).
- **Bookmark management**: FTS5 full-text search, category tree, colored tags, star / read-later / pin, recycle bin, drag-and-drop filing, and batch actions on the whole filtered result. The virtualized list scrolls through 20,000+ bookmarks without pagination.
- **Undo**: delete, move, batch tagging, star and read-state changes can be undone from the toast or with Ctrl+Z (last 20 steps).
- **Quick capture**: system tray, a global shortcut (Ctrl+Alt+S by default, configurable) that saves the link on the clipboard, and dropping a link onto the window; plus the browser extension and MCP server.
- **Automatic organizing**: title / description / icon / cover are fetched automatically; AI-generated descriptions, tags and categories (OpenAI-compatible, with DeepSeek / Tongyi / Zhipu presets and custom keys). Without an API key, built-in site rules, your own rules and similar bookmarks still assign categories and tags. Results are marked "auto" and can be accepted or reverted.
- **Link health**: failed fetches are retried automatically (1 min, 5 min, 30 min, 2 h, 12 h). The "Needs attention" view lists failed, dead and redirected links with batch retry, Web Archive replacement and "use redirected URL".
- **Background status**: the status bar shows enrichment progress (pause / resume), link-check progress and sync errors; the activity panel lists recent errors with per-item retry.
- **Knowledge graph and semantic search**: labeled nodes colored by category or domain, hover highlight, click to open a bookmark or filter by tag / category; embeddings from a local model, an API or a TF-IDF fallback, all stored locally.
- **Archive / import**: full static archive of a page (readable offline), bulk paste import, HTML / JSON / CSV / YAML import and export, duplicate detection and merge, smart folders, visit heatmap.
- **Commercial features**: activation-code licensing with device binding and an offline grace period, cloud sync, a paid portal for buying codes online, and a configurable backend (payment / email / login-channel policies are pluggable).
- **Quality**: unit tests plus a Playwright smoke test that drives the real Electron window in CI (xvfb).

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

## Run and test the desktop app

```bash
pnpm --filter @zhicang/shared build
pnpm dev:desktop                              # development mode

pnpm --filter @zhicang/desktop test           # unit tests
pnpm --filter @zhicang/desktop build
pnpm --filter @zhicang/desktop test:e2e       # Playwright desktop smoke test
xvfb-run -a pnpm --filter @zhicang/desktop test:e2e   # headless Linux
```

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Please report security issues privately as described in [SECURITY.md](SECURITY.md), and follow [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) when participating.

## Security

Please report vulnerabilities privately via [GitHub Security Advisories](https://github.com/gatesenman/zhizang/security/advisories/new). Do not open public issues for security reports. See [SECURITY.md](SECURITY.md).

## License

This project is licensed under the MIT license. See the [LICENSE](LICENSE) file for details.

## Checking for updates

- **Current version**: see `package.json` / `VERSION` in this repository, or the About dialog in the app.
- **Latest release**: open [GitHub Releases](https://github.com/gatesenman/zhizang/releases/latest), or use **Help → Check for updates…** in the desktop app.
- **Updating**: the installed desktop app can download and open the latest release installer; for source checkouts, `git pull` and reinstall as documented.
- **Command-line check (optional)**:

```bash
curl -s https://api.github.com/repos/gatesenman/zhizang/releases/latest | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('tag_name'), d.get('html_url'))"
```
