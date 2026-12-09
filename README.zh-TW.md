# 智藏 ZhiCang · AI 驅動的收藏夾管理桌面程序

[English](README.md) · [简体中文](README.zh-CN.md) · **繁體中文** · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

**最新發行版:** [v0.4.3-preview.1](https://github.com/gatesenman/zhizang/releases/tag/v0.4.3-preview.1) (預先發行)

> **2026-11 · 0.3.0 主線優化交付**：收藏→整理→找回→閱讀→復用已實現，並經隔離 Linux 桌面與真實 Chrome 擴充驗收；63 項測試及真實本地模型鏈路均有證據。Windows Setup/Portable 與原始碼/擴充採用 0.3.0 新檔名；安裝程式另提供四分卷與校驗 CMD。請先看 [Windows 使用說明](./Windows使用说明.md)、[主線優化與驗收說明](./主线优化与验收说明.md)、[原始碼執行說明](./交付说明.md)。未簽署，Windows 實機及線上商業服務尚未驗收。

## 介面截圖

![工作區：分類樹、精簡表格與網頁預覽](docs/screenshots/v1.0/01-workbench-preview.webp)

*工作區：分類樹、精簡表格與網頁預覽，包含自動整理結果與筆記*

| | |
| --- | --- |
| ![卡片檢視](docs/screenshots/v1.0/02-card-view.webp)<br>*卡片檢視：封面與佔位圖* | ![表格檢視](docs/screenshots/v1.0/03-table-view.webp)<br>*精簡表格檢視* |
| ![深色主題](docs/screenshots/v1.0/04-dark-theme.webp)<br>*深色主題* | ![知識圖譜](docs/screenshots/v1.0/05-knowledge-graph.webp)<br>*知識圖譜：標籤與分類色彩* |
| ![需要處理](docs/screenshots/v1.0/06-needs-attention.webp)<br>*需要處理：抓取失敗與失效連結* | ![背景活動](docs/screenshots/v1.0/07-activity-panel.webp)<br>*背景活動：富化、連結探測與同步* |
| ![設定](docs/screenshots/v1.0/08-settings.webp)<br>*設定* | ![首次執行精靈](docs/screenshots/v1.0/09-first-run-wizard.webp)<br>*首次執行精靈* |

## 功能特色

- **桌面工作區**：自訂標題列與應用程式選單；側欄 / 清單 / 預覽三個窗格可調整大小，並記住視窗尺寸與位置；卡片檢視與精簡表格檢視；淺色、深色與跟隨系統主題；設定、知識圖譜與統計資料為獨立檢視。
- **鍵盤與內容選單**：收藏、分類與標籤皆有右鍵選單；支援方向鍵、Enter、Delete、F2、Shift+F10 鍵盤操作、命令面板（Ctrl+K）與快捷鍵清單（Ctrl+/）。
- **收藏管理**：FTS5 全文搜尋、分類樹、彩色標籤、星標 / 稍後閱讀 / 置頂、回收桶、拖放歸類，以及對所有篩選結果執行批次操作。虛擬化清單可瀏覽 20,000+ 筆收藏，無需分頁。
- **復原**：可從提示訊息或使用 Ctrl+Z 復原刪除、移動、批次加標籤、星標與閱讀狀態變更（最近 20 步）。
- **快速收藏**：系統匣、全域快捷鍵（預設 Ctrl+Alt+S，可設定）用來收藏剪貼簿中的連結，也可將連結拖到視窗；另有瀏覽器擴充功能與 MCP 伺服器。
- **自動整理**：自動擷取標題 / 描述 / 圖示 / 封面；AI 產生描述、標籤與分類（相容 OpenAI，提供 DeepSeek / Tongyi / Zhipu 預設設定並支援自訂金鑰）。未設定 API 金鑰時，內建網站規則、自訂規則與相似收藏仍會指派分類與標籤。結果會標示「auto」，可接受或還原。
- **連結健康狀態**：抓取失敗會自動重試（1 分鐘、5 分鐘、30 分鐘、2 小時、12 小時）。「需要處理」檢視集中列出抓取失敗、失效與已重新導向的連結，可批次重試、替換成 Web Archive 存檔連結，或使用重新導向後的網址。
- **背景狀態**：狀態列顯示富化進度（可暫停 / 繼續）、連結探測進度與同步錯誤；背景活動面板列出近期錯誤，並可逐項重試。
- **知識圖譜與語意搜尋**：節點標示標籤並依分類或網域著色；懸停時醒目顯示相鄰節點；點擊可開啟收藏，或依標籤 / 分類篩選。嵌入向量由本地模型、API 或 TF-IDF 備援產生，並全部儲存在本機。
- **存檔 / 匯入**：網頁完整靜態存檔（可離線閱讀）、批次貼上匯入、HTML / JSON / CSV / YAML 匯入與匯出、重複偵測與合併、智慧資料夾、造訪熱力圖。
- **商業功能**：啟用碼授權（裝置綁定與離線寬限期）、雲端同步、線上購買啟用碼的付費入口，以及可設定的後端（付款 / 電子郵件 / 登入管道政策皆可替換）。
- **品質**：單元測試，以及在 CI（xvfb）中驅動真實 Electron 視窗的 Playwright 冒煙測試。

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

## 執行與測試桌面應用程式

```bash
pnpm --filter @zhicang/shared build
pnpm dev:desktop                              # 開發模式

pnpm --filter @zhicang/desktop test           # 單元測試
pnpm --filter @zhicang/desktop build
pnpm --filter @zhicang/desktop test:e2e       # Playwright 桌面端冒煙測試
xvfb-run -a pnpm --filter @zhicang/desktop test:e2e   # 無頭 Linux
```

## 貢獻

歡迎透過 Issue 和 Pull Request 參與，詳見 [CONTRIBUTING.md](CONTRIBUTING.md)。安全問題請按 [SECURITY.md](SECURITY.md) 私下回報。參與時請遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

## 安全性

請透過 [GitHub Security Advisories](https://github.com/gatesenman/zhizang/security/advisories/new) 私下回報安全漏洞，不要在公開 Issue 中回報。詳見 [SECURITY.md](SECURITY.md)。

## 授權條款

本專案使用 MIT 授權條款。詳見 [LICENSE](LICENSE) 檔案。

## 檢查更新

- **目前版本**：請查看本儲存庫的 `package.json` / `VERSION`，或應用程式的「關於」對話框。
- **最新發行版**：前往 [GitHub Releases](https://github.com/gatesenman/zhizang/releases/latest)，或在桌面應用程式中使用 **說明 → 檢查更新…**。
- **更新方式**：已安裝的桌面應用程式可下載並開啟最新發行版安裝程式；若使用原始碼，請執行 `git pull`，並依文件說明重新安裝。
- **命令列檢查（選用）**：

```bash
curl -s https://api.github.com/repos/gatesenman/zhizang/releases/latest | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('tag_name'), d.get('html_url'))"
```
