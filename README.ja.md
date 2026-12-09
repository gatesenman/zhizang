# zhizang

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · **日本語** · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

智蔵：本機の知識とブックマーク管理デスクトップアプリ

**最新リリース:** [v0.4.3-preview.1](https://github.com/gatesenman/zhizang/releases/tag/v0.4.3-preview.1) (プレリリース)

## スクリーンショット

![ワークスペース：カテゴリツリー、コンパクトな表、ページプレビュー](docs/screenshots/v1.0/01-workbench-preview.webp)

*ワークスペース：カテゴリツリー、コンパクトな表、ページプレビュー、自動整理の結果とメモ*

| | |
| --- | --- |
| ![カード表示](docs/screenshots/v1.0/02-card-view.webp)<br>*カバー画像とプレースホルダー付きカード表示* | ![テーブル表示](docs/screenshots/v1.0/03-table-view.webp)<br>*コンパクトなテーブル表示* |
| ![ダークテーマ](docs/screenshots/v1.0/04-dark-theme.webp)<br>*ダークテーマ* | ![ナレッジグラフ](docs/screenshots/v1.0/05-knowledge-graph.webp)<br>*ナレッジグラフ：ラベルとカテゴリ別の色* |
| ![要対応](docs/screenshots/v1.0/06-needs-attention.webp)<br>*要対応：取得失敗リンクと無効リンク* | ![バックグラウンドアクティビティ](docs/screenshots/v1.0/07-activity-panel.webp)<br>*バックグラウンドアクティビティ：情報取得、リンクチェック、同期* |
| ![設定](docs/screenshots/v1.0/08-settings.webp)<br>*設定* | ![初回起動ウィザード](docs/screenshots/v1.0/09-first-run-wizard.webp)<br>*初回起動ウィザード* |

## 機能

- **デスクトップワークスペース**：アプリメニュー付きのカスタムタイトルバー。サイドバー / リスト / プレビューの3ペインはサイズ変更でき、ウィンドウのサイズと位置を記憶。カード表示とコンパクトなテーブル表示、ライト / ダーク / システム追従テーマ。設定、ナレッジグラフ、統計は独立したビュー。
- **キーボードとコンテキストメニュー**：ブックマーク、カテゴリ、タグの右クリックメニュー；矢印キー、Enter、Delete、F2、Shift+F10 による操作、コマンドパレット（Ctrl+K）とショートカット一覧（Ctrl+/）。
- **ブックマーク管理**：FTS5 全文検索、カテゴリツリー、色付きタグ、スター / 後で読む / ピン留め、ごみ箱、ドラッグ＆ドロップでの分類、絞り込み結果全体への一括操作。仮想化リストでページ分割なしに 20,000+ 件をスクロール。
- **取り消し**：削除、移動、一括タグ付け、スター、既読状態の変更は、トーストまたは Ctrl+Z で取り消し可能（直近 20 件）。
- **クイックキャプチャ**：システムトレイ、クリップボードのリンクを保存するグローバルショートカット（既定 Ctrl+Alt+S、変更可能）、ウィンドウへのリンクのドロップ；ブラウザー拡張機能と MCP サーバーも利用可能。
- **自動整理**：タイトル / 説明 / アイコン / カバーを自動取得。AI が説明、タグ、カテゴリを生成（OpenAI 互換、DeepSeek / Tongyi / Zhipu のプリセットと独自キーに対応）。API キーがなくても組み込みサイトルール、独自ルール、類似ブックマークでカテゴリとタグを割り当て。結果には「auto」マークが付き、適用または取り消し可能。
- **リンクの健全性**：取得に失敗したリンクは自動再試行（1 分、5 分、30 分、2 時間、12 時間）。「要対応」ビューに取得失敗、無効、リダイレクトされたリンクをまとめ、再試行、Web Archive への置換、リダイレクト先 URL の使用を一括で実行。
- **バックグラウンドの状態**：ステータスバーに情報取得の進行状況（一時停止 / 再開）、リンクチェックの進行状況、同期エラーを表示。アクティビティパネルには最近のエラーが一覧表示され、項目ごとに再試行可能。
- **ナレッジグラフとセマンティック検索**：ラベル付きノードをカテゴリまたはドメイン別に色分けし、ホバーで隣接ノードを強調。クリックでブックマークを開くか、タグ / カテゴリで絞り込み。埋め込みベクトルはローカルモデル、API、TF-IDF のフォールバックから生成され、すべてローカルに保存。
- **アーカイブ / インポート**：ページ全体の静的アーカイブ（オフラインで閲覧可能）、リンクの一括貼り付け、HTML / JSON / CSV / YAML の入出力、重複検出と統合、スマートフォルダー、訪問ヒートマップ。
- **商用機能**：デバイス紐付けとオフライン猶予期間を備えたアクティベーションコードライセンス、クラウド同期、オンライン購入用の有料ポータル、設定可能なバックエンド（決済 / メール / ログイン経路のポリシーは差し替え可能）。
- **品質**：単体テストに加え、CI で xvfb を使って実際の Electron ウィンドウを操作する Playwright スモークテスト。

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

## デスクトップアプリの実行とテスト

```bash
pnpm --filter @zhicang/shared build
pnpm dev:desktop                              # 開発モード

pnpm --filter @zhicang/desktop test           # 単体テスト
pnpm --filter @zhicang/desktop build
pnpm --filter @zhicang/desktop test:e2e       # Playwright デスクトップスモークテスト
xvfb-run -a pnpm --filter @zhicang/desktop test:e2e   # ヘッドレス Linux
```

## 貢献

Issue とプルリクエストを歓迎します。リポジトリに CONTRIBUTING.md、SECURITY.md、または CODE_OF_CONDUCT.md がある場合は、それらに従ってください。

## ライセンス

本プロジェクトは MIT ライセンスです。詳細は [LICENSE](LICENSE) を参照してください。

## アップデートの確認

- **現在のバージョン**：このリポジトリの `package.json` / `VERSION`、またはアプリの「バージョン情報」ダイアログを参照してください。
- **最新リリース**：[GitHub Releases](https://github.com/gatesenman/zhizang/releases/latest) を開くか、デスクトップアプリで **ヘルプ → 更新を確認…** を選択してください。
- **更新方法**：インストール済みのデスクトップアプリは最新リリースのインストーラーをダウンロードして開けます。ソースから利用する場合は `git pull` し、ドキュメントの手順に従って再インストールしてください。
- **コマンドラインで確認（任意）**：

```bash
curl -s https://api.github.com/repos/gatesenman/zhizang/releases/latest | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('tag_name'), d.get('html_url'))"
```
