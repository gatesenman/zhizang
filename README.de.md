# zhizang

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · **Deutsch** · [Português](README.pt.md) · [Русский](README.ru.md)

Zhizang: Desktop-App zur lokalen Verwaltung von Wissen und Lesezeichen

**Aktuelle Version:** [v0.4.3-preview.1](https://github.com/gatesenman/zhizang/releases/tag/v0.4.3-preview.1) (Vorabversion)

Zhizang: Desktop-App zur lokalen Verwaltung von Wissen und Lesezeichen

## Screenshots

![Werkbank und lokale Seitenvorschau](docs/screenshots/工作台与本机网页预览-验收截图.webp)

*Werkbank und lokale Seitenvorschau*

![Werkbank und Notizen](docs/screenshots/mainline-0.3.0/主线验收-工作台与笔记.webp)

*Werkbank und Notizen*

![Dunkles Layout](docs/layout-polish/screenshots/暗色布局.webp)

*Dunkles Layout*

![Liste in voller Breite](docs/layout-polish/screenshots/全宽列表.webp)

*Liste in voller Breite*

![Einstellungen und Datenverzeichnis](docs/screenshots/设置与数据目录-0.2验收.webp)

*Einstellungen und Datenverzeichnis*

![Assistent beim ersten Start](docs/screenshots/首次运行向导-0.2验收.webp)

*Assistent beim ersten Start*

## Funktionen

- **Lesezeichenverwaltung**: Listen- und Kartenansicht, FTS5-Volltextsuche, Kategoriebaum, farbige Tags, Stern / später lesen / anheften, Papierkorb, Sortieren per Ziehen, Stapelaktionen, Kontextmenü und Befehlspalette (Strg+K).
- **KI-Funktionen**: automatisches Erfassen von Titel / Beschreibung / Symbol; KI-erzeugte Beschreibungen, Schlagwörter und Kategorien (OpenAI-kompatibel, mit Voreinstellungen für DeepSeek / Tongyi / Zhipu und eigenem Schlüssel); ein KI-Bereich rechts für die Suche in natürlicher Sprache (ohne Schlüssel Rückfall auf Stichwortsuche).
- **Archiv / Import**: ein vollständiges statisches Archiv einer Site (Textkörper plus Bilder als Data-URI eingebettet, offline lesbar), Import durch massenhaftes Einfügen von Links, Import und Export von HTML / JSON / CSV / YAML, Erkennung toter Links, Erkennung und Zusammenführung von Duplikaten, intelligente Ordner und eine Heatmap der Besuchsstatistik.
- **Kommerzielle Funktionen**: Lizenzierung per Aktivierungscode mit Gerätebindung und Offline-Nachfrist, Cloud-Sync, ein bezahltes Portal zum Online-Kauf von Codes und ein konfigurierbares Backend (Richtlinien für Zahlung, E-Mail und Anmeldewege sind austauschbar).
- ---

## Voraussetzungen

Siehe `.env.example`. Wichtige Einträge:

| Variable | Beschreibung |
| --- | --- |
| `PORT` | Backend-Port (Standard 3001) |
| `DATABASE_URL` | Postgres-Verbindungszeichenfolge; ohne Angabe wird SQLite verwendet |
| `JWT_SECRET` | Authentifizierungsgeheimnis; in der Produktion muss es geändert werden |
| `LICENSE_PRIVATE_KEY_PATH` / `LICENSE_PUBLIC_KEY_PATH` | Pfade der RS256-Lizenzschlüssel |
| `PORTAL_URL` / `PUBLIC_BASE_URL` | Öffentliche Adressen |
| `NEXT_PUBLIC_API_BASE` | Adresse, über die das Portal das Backend erreicht (zur Bauzeit eingefügt) |

Sind Zahlungs- / E-Mail-Kanäle leer, wird ein lokaler Mock- / Konsolenweg genutzt, damit Sie den Ablauf zuerst durchspielen und Zugangsdaten später eintragen können.

## Installation

```bash
pnpm install
cp .env.example .env   # bei Bedarf anpassen
```

## Mitwirken

Issues und Pull Requests sind willkommen. Wenn das Repository CONTRIBUTING.md, SECURITY.md oder CODE_OF_CONDUCT.md enthält, folgen Sie bitte diesen Dateien.

## Lizenz

Dieses Repository enthält keine LICENSE-Datei; die Lizenz ist daher nicht angegeben.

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

