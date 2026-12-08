# zhizang

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · **Español** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

Zhizang: aplicación de escritorio de gestión local de conocimientos y marcadores

**Última versión:** [v0.4.3-preview.1](https://github.com/gatesenman/zhizang/releases/tag/v0.4.3-preview.1) (prelanzamiento)

Zhizang: aplicación de escritorio de gestión local de conocimientos y marcadores

## Capturas de pantalla

![Banco de trabajo y vista previa de página local](docs/screenshots/工作台与本机网页预览-验收截图.webp)

*Banco de trabajo y vista previa de página local*

![Banco de trabajo y notas](docs/screenshots/mainline-0.3.0/主线验收-工作台与笔记.webp)

*Banco de trabajo y notas*

![Diseño oscuro](docs/layout-polish/screenshots/暗色布局.webp)

*Diseño oscuro*

![Lista de ancho completo](docs/layout-polish/screenshots/全宽列表.webp)

*Lista de ancho completo*

![Ajustes y directorio de datos](docs/screenshots/设置与数据目录-0.2验收.webp)

*Ajustes y directorio de datos*

![Asistente del primer arranque](docs/screenshots/首次运行向导-0.2验收.webp)

*Asistente del primer arranque*

## Funciones

- **Gestión de marcadores**: vistas de lista y de tarjetas, búsqueda de texto completo FTS5, árbol de categorías, etiquetas de color, estrella / leer más tarde / fijar, papelera, clasificación arrastrando, acciones por lotes, menú contextual y paleta de comandos (Ctrl+K).
- **Funciones de IA**: captura automática de título / descripción / icono; generación automática de descripciones, etiquetas y categorías (compatible con OpenAI, con preajustes DeepSeek / Tongyi / Zhipu y clave personalizada); un panel de IA a la derecha para búsqueda en lenguaje natural (si no hay clave, se pasa a búsqueda por palabras).
- **Archivo / importación**: un archivo estático completo de un sitio (cuerpo e imágenes incrustadas como data URI, legible sin conexión), importación pegando enlaces en lote, importación y exportación HTML / JSON / CSV / YAML, detección de enlaces rotos, detección y fusión de duplicados, carpetas inteligentes y un mapa de calor de estadísticas de visitas.
- **Funciones comerciales**: licencias por código de activación con vinculación al dispositivo y un periodo de gracia sin conexión, sincronización en la nube, un portal de pago para comprar códigos en línea y un backend configurable (las políticas de pago, correo e inicio de sesión son intercambiables).
- ---

## Requisitos

Véase `.env.example`. Elementos clave:

| Variable | Descripción |
| --- | --- |
| `PORT` | Puerto del backend (predeterminado 3001) |
| `DATABASE_URL` | Cadena de conexión de Postgres; si no se define, se usa SQLite |
| `JWT_SECRET` | Secreto de autenticación; hay que cambiarlo en producción |
| `LICENSE_PRIVATE_KEY_PATH` / `LICENSE_PUBLIC_KEY_PATH` | Rutas de las claves RS256 de la licencia |
| `PORTAL_URL` / `PUBLIC_BASE_URL` | Direcciones públicas |
| `NEXT_PUBLIC_API_BASE` | Dirección con la que el portal llega al backend (se inyecta en la compilación) |

Si los canales de pago / correo se dejan vacíos, se usa una vía local de simulación / consola para recorrer primero el flujo y rellenar las credenciales después.

## Instalación

```bash
pnpm install
cp .env.example .env   # editar según sea necesario
```

## Contribuir

Se aceptan incidencias y solicitudes de incorporación. Si el repositorio incluye CONTRIBUTING.md, SECURITY.md o CODE_OF_CONDUCT.md, sígalos.

## Licencia

Este repositorio no incluye un archivo LICENSE, por lo que la licencia no está especificada.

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

