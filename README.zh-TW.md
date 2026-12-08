# 智藏 ZhiCang · AI 驅動的收藏夾管理桌面程序

[English](README.md) · [简体中文](README.zh-CN.md) · **繁體中文** · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

> **2026-11 · 0.3.0 主線優化交付**：收藏→整理→找回→閱讀→復用已實現並經隔離Linux桌面/真Chrome擴充驗收，63項測試及真實本地模型鏈路有證據。Windows Setup/Portable與源碼/擴充採用0.3.0新文件名；安裝器另提供四分卷+校驗CMD。先看 [Windows使用說明](./Windows使用说明.md)、[主線優化與驗收說明](./主线优化与验收说明.md)、[源碼運行說明](./交付说明.md)。未籤名、Windows實機及線上商業服務未驗收。

**最新發行版:** [v0.4.3-preview.1](https://github.com/gatesenman/zhizang/releases/tag/v0.4.3-preview.1) (預先發行)

> **2026-11 · 0.3.0 主線優化交付**：收藏→整理→找回→閱讀→復用已實現並經隔離Linux桌面/真Chrome擴充驗收，63項測試及真實本地模型鏈路有證據。Windows Setup/Portable與源碼/擴充採用0.3.0新文件名；安裝器另提供四分卷+校驗CMD。先看 [Windows使用說明](./Windows使用说明.md)、[主線優化與驗收說明](./主线优化与验收说明.md)、[源碼運行說明](./交付说明.md)。未籤名、Windows實機及線上商業服務未驗收。

## 介面截圖

![工作檯與本機網頁預覽](docs/screenshots/工作台与本机网页预览-验收截图.webp)

*工作檯與本機網頁預覽*

![工作檯與筆記](docs/screenshots/mainline-0.3.0/主线验收-工作台与笔记.webp)

*工作檯與筆記*

![暗色布局](docs/layout-polish/screenshots/暗色布局.webp)

*暗色布局*

![全寬列表](docs/layout-polish/screenshots/全宽列表.webp)

*全寬列表*

![設定與資料目錄](docs/screenshots/设置与数据目录-0.2验收.webp)

*設定與資料目錄*

![首次運行嚮導](docs/screenshots/首次运行向导-0.2验收.webp)

*首次運行嚮導*

## 功能特色

- **收藏管理**：列表/卡片雙視圖、FTS5 全文搜尋、分類樹、彩色標籤、星標/稍後讀/置頂、回收站、拖拽歸類、批量操作、右鍵菜單、命令面板（Ctrl+K）。
- **AI 能力**：自動抓取標題/描述/圖標、AI 自動生成描述/標籤/分類（OpenAI 相容，預置 DeepSeek/通義/智譜，支持自定義 KEY），右側 AI 面板自然語言檢索（無 Key 降級關鍵詞檢索）。
- **存檔/匯入**：網站完整靜態化存檔（正文 + 圖片內聯 data URI，斷網可讀）、批量貼上連結匯入、HTML/JSON/CSV/YAML 匯入匯出、失效連結檢測、重複檢測合併、智能資料夾、訪問統計熱力圖。
- **商業化**：激活碼授權 + 設備綁定 + 離線寬限、雲同步、付費門戶在線購碼、可配置後臺（支付/郵件/登入渠道策略可插拔）。
- ---

## 執行環境

見 `.env.example`，關鍵項：

| 變量 | 說明 |
| --- | --- |
| `PORT` | 後端連接埠（預設 3001） |
| `DATABASE_URL` | Postgres 連接串；不設則用 SQLite |
| `JWT_SECRET` | 鑑權密鑰，生產必須改 |
| `LICENSE_PRIVATE_KEY_PATH` / `LICENSE_PUBLIC_KEY_PATH` | 許可證 RS256 密鑰路徑 |
| `PORTAL_URL` / `PUBLIC_BASE_URL` | 對外地址 |
| `NEXT_PUBLIC_API_BASE` | 門戶訪問後端的地址（構建期注入） |

支付/郵件渠道留空即走本地 mock / console，便於先跑通流程，憑證後填。

## 安裝

```bash
pnpm install
cp .env.example .env   # 按需修改
```

## 貢獻

歡迎透過 Issue 和 Pull Request 參與，詳見 [CONTRIBUTING.md](CONTRIBUTING.md)。安全問題請按 [SECURITY.md](SECURITY.md) 私下回報。參與時請遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

## 安全性

請透過 [GitHub Security Advisories](https://github.com/gatesenman/zhizang/security/advisories/new) 私下回報安全漏洞，不要在公開 Issue 中回報。詳見 [SECURITY.md](SECURITY.md)。

## 授權條款

本專案使用 MIT 授權條款。詳見 [LICENSE](LICENSE) 檔案。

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

