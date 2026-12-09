# zhizang

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · **Español** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

Zhizang: aplicación de escritorio de gestión local de conocimientos y marcadores

**Última versión:** [v0.4.3-preview.1](https://github.com/gatesenman/zhizang/releases/tag/v0.4.3-preview.1) (prelanzamiento)

## Capturas de pantalla

![Espacio de trabajo: árbol de categorías, tabla compacta y vista previa](docs/screenshots/v1.0/01-workbench-preview.webp)

*Espacio de trabajo: árbol de categorías, tabla compacta y vista previa, con resultados de organización automática y notas*

| | |
| --- | --- |
| ![Vista de tarjetas](docs/screenshots/v1.0/02-card-view.webp)<br>*Vista de tarjetas con portadas y marcadores de posición* | ![Vista de tabla](docs/screenshots/v1.0/03-table-view.webp)<br>*Vista de tabla compacta* |
| ![Tema oscuro](docs/screenshots/v1.0/04-dark-theme.webp)<br>*Tema oscuro* | ![Grafo de conocimiento](docs/screenshots/v1.0/05-knowledge-graph.webp)<br>*Grafo de conocimiento con etiquetas y colores por categoría* |
| ![Pendientes de atención](docs/screenshots/v1.0/06-needs-attention.webp)<br>*Pendientes de atención: enlaces fallidos y no disponibles* | ![Actividad en segundo plano](docs/screenshots/v1.0/07-activity-panel.webp)<br>*Actividad en segundo plano: enriquecimiento, comprobación de enlaces y sincronización* |
| ![Ajustes](docs/screenshots/v1.0/08-settings.webp)<br>*Ajustes* | ![Asistente de primer inicio](docs/screenshots/v1.0/09-first-run-wizard.webp)<br>*Asistente de primer inicio* |

## Funciones

- **Espacio de trabajo de escritorio**: barra de título personalizada con menú de aplicación; tres paneles redimensionables (barra lateral / lista / vista previa) que recuerdan el tamaño y la posición de la ventana; vista de tarjetas y tabla compacta; temas claro, oscuro y según el sistema; ajustes, grafo de conocimiento y estadísticas como vistas independientes.
- **Teclado y menús contextuales**: menús al hacer clic derecho en marcadores, categorías y etiquetas; navegación con flechas, Enter, Delete, F2 y Shift+F10; paleta de comandos (Ctrl+K) y lista de atajos (Ctrl+/).
- **Gestión de marcadores**: búsqueda de texto completo FTS5, árbol de categorías, etiquetas de colores, marcar con estrella / leer más tarde / fijar, papelera, clasificación mediante arrastrar y soltar y acciones por lotes en todos los resultados filtrados. La lista virtualizada permite recorrer 20.000+ marcadores sin paginación.
- **Deshacer**: se pueden deshacer eliminaciones, movimientos, etiquetado por lotes, cambios de estrella y de estado de lectura desde el aviso o con Ctrl+Z (últimos 20 pasos).
- **Captura rápida**: bandeja del sistema, atajo global (Ctrl+Alt+S por defecto, configurable) para guardar el enlace del portapapeles y posibilidad de soltar un enlace en la ventana; también incluye la extensión del navegador y el servidor MCP.
- **Organización automática**: captura automática de título / descripción / icono / portada; la IA genera descripciones, etiquetas y categorías (compatible con OpenAI, con preajustes DeepSeek / Tongyi / Zhipu y claves personalizadas). Sin clave de API, las reglas de sitios integradas, las reglas propias y los marcadores similares siguen asignando categorías y etiquetas. Los resultados llevan la marca «auto» y se pueden aceptar o revertir.
- **Estado de los enlaces**: los fallos de captura se reintentan automáticamente (1 min, 5 min, 30 min, 2 h, 12 h). La vista «Pendientes de atención» reúne enlaces fallidos, no disponibles y redirigidos, con acciones por lotes para reintentar, sustituir por un enlace de Web Archive o usar la URL de destino.
- **Estado en segundo plano**: la barra de estado muestra el progreso del enriquecimiento (pausa / reanudación), la comprobación de enlaces y los errores de sincronización; el panel de actividad enumera los errores recientes y permite reintentar cada elemento.
- **Grafo de conocimiento y búsqueda semántica**: nodos etiquetados con colores por categoría o dominio y resaltado de nodos vecinos al pasar el cursor; se puede abrir un marcador o filtrar por etiqueta / categoría al hacer clic. Las incrustaciones proceden de un modelo local, una API o una alternativa TF-IDF, y se almacenan localmente.
- **Archivo / importación**: archivo estático completo de una página (legible sin conexión), importación pegando enlaces en lote, importación y exportación HTML / JSON / CSV / YAML, detección y combinación de duplicados, carpetas inteligentes y mapa de calor de visitas.
- **Funciones comerciales**: licencias con código de activación, vinculación al dispositivo y periodo de gracia sin conexión; sincronización en la nube; portal de pago para comprar códigos en línea; backend configurable con políticas intercambiables de pago / correo / inicio de sesión.
- **Calidad**: pruebas unitarias y una prueba de humo con Playwright que maneja la ventana real de Electron en CI (xvfb).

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

## Ejecutar y probar la aplicación de escritorio

```bash
pnpm --filter @zhicang/shared build
pnpm dev:desktop                              # modo de desarrollo

pnpm --filter @zhicang/desktop test           # pruebas unitarias
pnpm --filter @zhicang/desktop build
pnpm --filter @zhicang/desktop test:e2e       # prueba de humo de escritorio con Playwright
xvfb-run -a pnpm --filter @zhicang/desktop test:e2e   # Linux sin pantalla
```

## Contribuir

Se aceptan incidencias y solicitudes de incorporación. Si el repositorio incluye CONTRIBUTING.md, SECURITY.md o CODE_OF_CONDUCT.md, sígalos.

## Licencia

Este proyecto se distribuye bajo la licencia MIT. Consulta el archivo [LICENSE](LICENSE).

## Buscar actualizaciones

- **Versión actual**: consulta `package.json` / `VERSION` en este repositorio o el diálogo «Acerca de» de la aplicación.
- **Última versión**: abre [GitHub Releases](https://github.com/gatesenman/zhizang/releases/latest) o selecciona **Ayuda → Buscar actualizaciones…** en la aplicación de escritorio.
- **Actualización**: la aplicación de escritorio instalada puede descargar y abrir el instalador de la última versión; en una copia del código fuente, ejecuta `git pull` y reinstala según la documentación.
- **Comprobación desde la línea de comandos (opcional)**:

```bash
curl -s https://api.github.com/repos/gatesenman/zhizang/releases/latest | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('tag_name'), d.get('html_url'))"
```
