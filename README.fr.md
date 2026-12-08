# zhizang

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · **Français** · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

Zhizang : application bureau de gestion locale des connaissances et des signets

**Dernière version:** [v0.4.3-preview.1](https://github.com/gatesenman/zhizang/releases/tag/v0.4.3-preview.1) (préversion)

Zhizang : application bureau de gestion locale des connaissances et des signets

## Captures d'écran

![Banc de travail et aperçu de page locale](docs/screenshots/工作台与本机网页预览-验收截图.webp)

*Banc de travail et aperçu de page locale*

![Banc de travail et notes](docs/screenshots/mainline-0.3.0/主线验收-工作台与笔记.webp)

*Banc de travail et notes*

![Disposition sombre](docs/layout-polish/screenshots/暗色布局.webp)

*Disposition sombre*

![Liste en pleine largeur](docs/layout-polish/screenshots/全宽列表.webp)

*Liste en pleine largeur*

![Paramètres et répertoire de données](docs/screenshots/设置与数据目录-0.2验收.webp)

*Paramètres et répertoire de données*

![Assistant du premier lancement](docs/screenshots/首次运行向导-0.2验收.webp)

*Assistant du premier lancement*

## Fonctionnalités

- **Gestion des favoris** : vues liste et cartes, recherche plein texte FTS5, arbre de catégories, étiquettes colorées, étoile / lire plus tard / épingler, corbeille, classement par glisser-déposer, actions par lots, menu contextuel et palette de commandes (Ctrl+K).
- **Fonctions IA** : capture automatique du titre / de la description / de l'icône ; génération automatique de descriptions, d'étiquettes et de catégories (compatible OpenAI, avec préréglages DeepSeek / Tongyi / Zhipu et clé personnalisée) ; un panneau IA à droite pour la recherche en langage naturel (sans clé, bascule vers une recherche par mots-clés).
- **Archive / import** : une archive statique complète d'un site (corps et images intégrées en data URI, lisible hors ligne), import par collage en masse de liens, import et export HTML / JSON / CSV / YAML, détection des liens morts, détection et fusion des doublons, dossiers intelligents et une carte de chaleur des statistiques de visite.
- **Fonctions commerciales** : licences par code d'activation avec liaison à l'appareil et une période de grâce hors ligne, synchronisation cloud, un portail payant pour acheter des codes en ligne, et un backend configurable (les politiques de paiement, d'e-mail et de connexion sont remplaçables).
- ---

## Prérequis

Voir `.env.example`. Éléments clés :

| Variable | Description |
| --- | --- |
| `PORT` | Port du backend (par défaut 3001) |
| `DATABASE_URL` | Chaîne de connexion Postgres ; si elle n'est pas définie, SQLite est utilisé |
| `JWT_SECRET` | Secret d'authentification ; à changer en production |
| `LICENSE_PRIVATE_KEY_PATH` / `LICENSE_PUBLIC_KEY_PATH` | Chemins des clés RS256 de licence |
| `PORTAL_URL` / `PUBLIC_BASE_URL` | Adresses publiques |
| `NEXT_PUBLIC_API_BASE` | Adresse par laquelle le portail atteint le backend (injectée à la construction) |

Si les canaux de paiement / e-mail sont laissés vides, un chemin local de simulation / console est utilisé pour parcourir d'abord le flux et renseigner les identifiants plus tard.

## Installation

```bash
pnpm install
cp .env.example .env   # modifier au besoin
```

## Contribution

Les issues et les pull requests sont les bienvenues. Si le dépôt contient CONTRIBUTING.md, SECURITY.md ou CODE_OF_CONDUCT.md, merci de les suivre.

## Licence

Ce dépôt n'inclut pas de fichier LICENSE ; la licence n'est donc pas spécifiée.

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

