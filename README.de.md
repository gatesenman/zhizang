# zhizang

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · **Deutsch** · [Português](README.pt.md) · [Русский](README.ru.md)

Zhizang: Desktop-App zur lokalen Verwaltung von Wissen und Lesezeichen

**Aktuelle Version:** [v0.4.3-preview.1](https://github.com/gatesenman/zhizang/releases/tag/v0.4.3-preview.1) (Vorabversion)

## Screenshots

![Arbeitsbereich: Kategorienbaum, kompakte Tabelle und Seitenvorschau](docs/screenshots/v1.0/01-workbench-preview.webp)

*Arbeitsbereich: Kategorienbaum, kompakte Tabelle und Seitenvorschau mit automatischen Organisationsergebnissen und Notizen*

| | |
| --- | --- |
| ![Kartenansicht](docs/screenshots/v1.0/02-card-view.webp)<br>*Kartenansicht mit Titelbildern und Platzhaltern* | ![Tabellenansicht](docs/screenshots/v1.0/03-table-view.webp)<br>*Kompakte Tabellenansicht* |
| ![Dunkles Design](docs/screenshots/v1.0/04-dark-theme.webp)<br>*Dunkles Design* | ![Wissensgraph](docs/screenshots/v1.0/05-knowledge-graph.webp)<br>*Wissensgraph mit Beschriftungen und Kategoriefarben* |
| ![Zu bearbeiten](docs/screenshots/v1.0/06-needs-attention.webp)<br>*Zu bearbeiten: fehlgeschlagene Abrufe und ungültige Links* | ![Hintergrundaktivitäten](docs/screenshots/v1.0/07-activity-panel.webp)<br>*Hintergrundaktivitäten: Anreicherung, Linkprüfung, Synchronisierung* |
| ![Einstellungen](docs/screenshots/v1.0/08-settings.webp)<br>*Einstellungen* | ![Assistent beim ersten Start](docs/screenshots/v1.0/09-first-run-wizard.webp)<br>*Assistent beim ersten Start* |

## Funktionen

- **Desktop-Arbeitsbereich**: eigene Titelleiste mit Anwendungsmenü; drei größenverstellbare Bereiche (Seitenleiste / Liste / Vorschau), die Fenstergröße und -position speichern; Karten- und kompakte Tabellenansicht; helle, dunkle und systemabhängige Designs; Einstellungen, Wissensgraph und Statistiken als eigene Ansichten.
- **Tastatur und Kontextmenüs**: Rechtsklickmenüs für Lesezeichen, Kategorien und Tags; Tastaturbedienung mit Pfeiltasten, Enter, Delete, F2 und Shift+F10; Befehlspalette (Ctrl+K) und Übersicht der Tastenkürzel (Ctrl+/).
- **Lesezeichenverwaltung**: FTS5-Volltextsuche, Kategorienbaum, farbige Tags, Stern / später lesen / anheften, Papierkorb, Zuordnung per Drag-and-drop und Stapelaktionen für alle gefilterten Ergebnisse. Die virtualisierte Liste lässt ohne Seitenwechsel durch 20.000+ Lesezeichen scrollen.
- **Rückgängig**: Löschen, Verschieben, Stapel-Tagging sowie Änderungen an Stern und Lesestatus lassen sich über die Meldung oder mit Ctrl+Z rückgängig machen (letzte 20 Schritte).
- **Schnellerfassung**: System-Tray, globales Tastenkürzel (standardmäßig Ctrl+Alt+S, konfigurierbar) zum Speichern des Links aus der Zwischenablage und Ablegen eines Links auf dem Fenster; außerdem Browser-Erweiterung und MCP-Server.
- **Automatische Organisation**: Titel / Beschreibung / Symbol / Titelbild werden automatisch abgerufen. Die KI erstellt Beschreibungen, Tags und Kategorien (OpenAI-kompatibel, mit DeepSeek / Tongyi / Zhipu-Voreinstellungen und eigenen Schlüsseln). Ohne API-Schlüssel weisen integrierte Website-Regeln, eigene Regeln und ähnliche Lesezeichen weiterhin Kategorien und Tags zu. Ergebnisse sind mit „auto“ markiert und können übernommen oder zurückgenommen werden.
- **Linkstatus**: Fehlgeschlagene Abrufe werden automatisch wiederholt (1 Min., 5 Min., 30 Min., 2 Std., 12 Std.). Die Ansicht „Zu bearbeiten“ sammelt fehlgeschlagene, ungültige und umgeleitete Links; Stapelaktionen können erneut versuchen, durch einen Web-Archive-Link ersetzen oder die umgeleitete URL übernehmen.
- **Hintergrundstatus**: Die Statusleiste zeigt den Fortschritt der Anreicherung (Pause / Fortsetzen), der Linkprüfung und Synchronisierungsfehler; das Aktivitätsfenster listet aktuelle Fehler mit Wiederholung pro Eintrag.
- **Wissensgraph und semantische Suche**: beschriftete, nach Kategorie oder Domain eingefärbte Knoten; beim Darüberfahren werden benachbarte Knoten hervorgehoben. Ein Klick öffnet ein Lesezeichen oder filtert nach Tag / Kategorie. Embeddings stammen aus einem lokalen Modell, einer API oder einem TF-IDF-Fallback und werden lokal gespeichert.
- **Archiv / Import**: vollständiges statisches Seitenarchiv (offline lesbar), Import durch Einfügen mehrerer Links, HTML- / JSON- / CSV- / YAML-Import und -Export, Duplikaterkennung und -zusammenführung, intelligente Ordner und Besuchs-Heatmap.
- **Kommerzielle Funktionen**: Aktivierungscode-Lizenzen mit Gerätebindung und Offline-Kulanzzeit, Cloud-Synchronisierung, kostenpflichtiges Portal zum Online-Kauf von Codes und konfigurierbares Backend (Richtlinien für Zahlung / E-Mail / Anmeldekanäle sind austauschbar).
- **Qualität**: Unit-Tests und ein Playwright-Rauchtest, der im CI das echte Electron-Fenster über xvfb steuert.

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

## Desktop-App ausführen und testen

```bash
pnpm --filter @zhicang/shared build
pnpm dev:desktop                              # Entwicklungsmodus

pnpm --filter @zhicang/desktop test           # Unit-Tests
pnpm --filter @zhicang/desktop build
pnpm --filter @zhicang/desktop test:e2e       # Playwright-Rauchtest der Desktop-App
xvfb-run -a pnpm --filter @zhicang/desktop test:e2e   # Linux ohne grafische Oberfläche
```

## Mitwirken

Issues und Pull Requests sind willkommen. Wenn das Repository CONTRIBUTING.md, SECURITY.md oder CODE_OF_CONDUCT.md enthält, folgen Sie bitte diesen Dateien.

## Lizenz

Dieses Projekt steht unter der MIT-Lizenz. Details siehe [LICENSE](LICENSE).

## Nach Updates suchen

- **Aktuelle Version**: siehe `package.json` / `VERSION` in diesem Repository oder den Info-Dialog der App.
- **Neueste Version**: öffne [GitHub Releases](https://github.com/gatesenman/zhizang/releases/latest) oder wähle in der Desktop-App **Hilfe → Nach Updates suchen…**.
- **Aktualisierung**: Die installierte Desktop-App kann den Installer der neuesten Version herunterladen und öffnen; bei einem Quellcode-Checkout `git pull` ausführen und wie dokumentiert neu installieren.
- **Prüfung über die Befehlszeile (optional)**:

```bash
curl -s https://api.github.com/repos/gatesenman/zhizang/releases/latest | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('tag_name'), d.get('html_url'))"
```
