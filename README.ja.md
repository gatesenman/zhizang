# zhizang

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · **日本語** · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

智蔵：本機の知識とブックマーク管理デスクトップアプリ

**最新リリース:** [v0.4.3-preview.1](https://github.com/gatesenman/zhizang/releases/tag/v0.4.3-preview.1) (プレリリース)

智蔵：本機の知識とブックマーク管理デスクトップアプリ

## スクリーンショット

![作業台とローカルページプレビュー](docs/screenshots/工作台与本机网页预览-验收截图.webp)

*作業台とローカルページプレビュー*

![作業台とメモ](docs/screenshots/mainline-0.3.0/主线验收-工作台与笔记.webp)

*作業台とメモ*

![ダークレイアウト](docs/layout-polish/screenshots/暗色布局.webp)

*ダークレイアウト*

![全幅の一覧](docs/layout-polish/screenshots/全宽列表.webp)

*全幅の一覧*

![設定とデータディレクトリ](docs/screenshots/设置与数据目录-0.2验收.webp)

*設定とデータディレクトリ*

![初回実行ウィザード](docs/screenshots/首次运行向导-0.2验收.webp)

*初回実行ウィザード*

## 機能

- **ブックマーク管理**：リスト/カード表示、FTS5 全文検索、分類ツリー、色付きタグ、スター/後で読む/ピン留め、ごみ箱、ドラッグでの分類、一括操作、コンテキストメニュー、コマンドパレット（Ctrl+K）。
- **AI 機能**：タイトル / 説明 / アイコンの自動取得、AI による説明 / タグ / 分類の自動生成（OpenAI 互換。DeepSeek / 通義 / 智譜をプリセット、カスタム KEY に対応）、右側 AI パネルでの自然言語検索（キーがないときはキーワード検索に降格）。
- **アーカイブ / インポート**：サイトの完全な静的アーカイブ（本文 + 画像を data URI でインライン。オフラインで読める）、リンクの一括貼り付けインポート、HTML / JSON / CSV / YAML の入出力、リンク切れ検出、重複の検出と統合、スマートフォルダ、訪問統計のヒートマップ。
- **商用機能**：アクティベーションコードによるライセンス（デバイス紐付けとオフライン猶予）、クラウド同期、オンラインでコードを買う有料ポータル、設定可能なバックエンド（支払い / メール / ログイン経路の方針は差し替え可能）。
- ---

## 動作環境

`.env.example` を参照。主な項目：

| 変数 | 説明 |
| --- | --- |
| `PORT` | バックエンドのポート（既定 3001） |
| `DATABASE_URL` | Postgres 接続文字列。未設定なら SQLite を使う |
| `JWT_SECRET` | 認証用の秘密。本番では必ず変更 |
| `LICENSE_PRIVATE_KEY_PATH` / `LICENSE_PUBLIC_KEY_PATH` | ライセンス RS256 鍵のパス |
| `PORTAL_URL` / `PUBLIC_BASE_URL` | 公開アドレス |
| `NEXT_PUBLIC_API_BASE` | ポータルがバックエンドへ達するアドレス（構築時に注入） |

支払い / メール経路を空にすると、ローカルの mock / console を使い、まず流れを通してから後で資格情報を入れられます。

## インストール

```bash
pnpm install
cp .env.example .env   # 必要に応じて編集
```

## 貢献

Issue とプルリクエストを歓迎します。リポジトリに CONTRIBUTING.md、SECURITY.md、または CODE_OF_CONDUCT.md がある場合は、それらに従ってください。

## ライセンス

このリポジトリには LICENSE ファイルがなく、ライセンスは未指定です。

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

