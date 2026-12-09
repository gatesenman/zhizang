# zhizang

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · **Français** · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

Zhizang : application bureau de gestion locale des connaissances et des signets

**Dernière version:** [v0.4.3-preview.1](https://github.com/gatesenman/zhizang/releases/tag/v0.4.3-preview.1) (préversion)

## Captures d'écran

![Espace de travail : arborescence des catégories, tableau compact et aperçu de page](docs/screenshots/v1.0/01-workbench-preview.webp)

*Espace de travail : arborescence des catégories, tableau compact et aperçu de page, avec résultats de classement automatique et notes*

| | |
| --- | --- |
| ![Vue en cartes](docs/screenshots/v1.0/02-card-view.webp)<br>*Vue en cartes avec couvertures et espaces réservés* | ![Vue en tableau](docs/screenshots/v1.0/03-table-view.webp)<br>*Vue en tableau compact* |
| ![Thème sombre](docs/screenshots/v1.0/04-dark-theme.webp)<br>*Thème sombre* | ![Graphe de connaissances](docs/screenshots/v1.0/05-knowledge-graph.webp)<br>*Graphe avec libellés et couleurs par catégorie* |
| ![À traiter](docs/screenshots/v1.0/06-needs-attention.webp)<br>*À traiter : échecs de récupération et liens morts* | ![Activité en arrière-plan](docs/screenshots/v1.0/07-activity-panel.webp)<br>*Activité en arrière-plan : enrichissement, vérification des liens, synchronisation* |
| ![Paramètres](docs/screenshots/v1.0/08-settings.webp)<br>*Paramètres* | ![Assistant de première exécution](docs/screenshots/v1.0/09-first-run-wizard.webp)<br>*Assistant de première exécution* |

## Fonctionnalités

- **Espace de travail** : barre de titre personnalisée avec menu de l’application ; trois volets redimensionnables (barre latérale / liste / aperçu) qui mémorisent la taille et la position de la fenêtre ; vues en cartes et en tableau compact ; thèmes clair, sombre et selon le système ; paramètres, graphe de connaissances et statistiques dans des vues distinctes.
- **Clavier et menus contextuels** : menus par clic droit sur les favoris, catégories et étiquettes ; navigation avec les flèches, Enter, Delete, F2 et Shift+F10 ; palette de commandes (Ctrl+K) et liste des raccourcis (Ctrl+/).
- **Gestion des favoris** : recherche plein texte FTS5, arborescence des catégories, étiquettes colorées, étoile / lire plus tard / épingler, corbeille, classement par glisser-déposer et actions groupées sur tous les résultats filtrés. La liste virtualisée permet de parcourir 20 000+ favoris sans pagination.
- **Annulation** : suppression, déplacement, ajout groupé d’étiquettes, étoile et changements d’état de lecture peuvent être annulés depuis la notification ou avec Ctrl+Z (20 dernières opérations).
- **Capture rapide** : icône dans la zone de notification, raccourci global (Ctrl+Alt+S par défaut, configurable) pour enregistrer le lien du presse-papiers, et dépôt d’un lien sur la fenêtre ; extension de navigateur et serveur MCP également disponibles.
- **Organisation automatique** : récupération automatique du titre / de la description / de l’icône / de la couverture ; l’IA génère descriptions, étiquettes et catégories (compatible OpenAI, préréglages DeepSeek / Tongyi / Zhipu et clés personnalisées). Sans clé API, les règles intégrées par site, vos propres règles et les favoris similaires attribuent toujours catégories et étiquettes. Les résultats portent la marque « auto » et peuvent être acceptés ou annulés.
- **État des liens** : les échecs de récupération sont réessayés automatiquement (1 min, 5 min, 30 min, 2 h, 12 h). La vue « À traiter » regroupe les liens en échec, morts ou redirigés, avec des actions groupées pour réessayer, remplacer par un lien Web Archive ou utiliser l’URL de redirection.
- **État en arrière-plan** : la barre d’état affiche la progression de l’enrichissement (pause / reprise), la vérification des liens et les erreurs de synchronisation ; le panneau d’activité répertorie les erreurs récentes et permet de réessayer chaque élément.
- **Graphe de connaissances et recherche sémantique** : nœuds étiquetés, colorés par catégorie ou domaine ; survol pour mettre en évidence les voisins ; clic pour ouvrir un favori ou filtrer par étiquette / catégorie. Les embeddings proviennent d’un modèle local, d’une API ou d’un repli TF-IDF, et sont tous stockés localement.
- **Archive / import** : archive statique complète d’une page (lisible hors ligne), import groupé par collage de liens, import et export HTML / JSON / CSV / YAML, détection et fusion des doublons, dossiers intelligents et carte thermique des visites.
- **Fonctions commerciales** : licences par code d’activation avec liaison à l’appareil et délai de grâce hors ligne, synchronisation cloud, portail payant pour acheter des codes en ligne et backend configurable (politiques de paiement / e-mail / connexion remplaçables).
- **Qualité** : tests unitaires et test de fumée Playwright pilotant la véritable fenêtre Electron en CI (xvfb).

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

## Exécuter et tester l’application de bureau

```bash
pnpm --filter @zhicang/shared build
pnpm dev:desktop                              # mode développement

pnpm --filter @zhicang/desktop test           # tests unitaires
pnpm --filter @zhicang/desktop build
pnpm --filter @zhicang/desktop test:e2e       # test de fumée de bureau Playwright
xvfb-run -a pnpm --filter @zhicang/desktop test:e2e   # Linux sans interface graphique
```

## Contribution

Les issues et les pull requests sont les bienvenues. Si le dépôt contient CONTRIBUTING.md, SECURITY.md ou CODE_OF_CONDUCT.md, merci de les suivre.

## Licence

Ce projet est distribué sous licence MIT. Voir le fichier [LICENSE](LICENSE).

## Vérifier les mises à jour

- **Version actuelle** : consultez `package.json` / `VERSION` dans ce dépôt ou la boîte de dialogue « À propos » de l’application.
- **Dernière version** : ouvrez [GitHub Releases](https://github.com/gatesenman/zhizang/releases/latest) ou choisissez **Aide → Vérifier les mises à jour…** dans l’application de bureau.
- **Mise à jour** : l’application de bureau installée peut télécharger et ouvrir l’installateur de la dernière version ; pour une copie du code source, exécutez `git pull` et réinstallez selon la documentation.
- **Vérification en ligne de commande (facultative)** :

```bash
curl -s https://api.github.com/repos/gatesenman/zhizang/releases/latest | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('tag_name'), d.get('html_url'))"
```
