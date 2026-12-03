# zhizang

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · **Português** · [Русский](README.ru.md)

Zhizang: aplicação de ambiente de trabalho de gestão local de conhecimentos e marcadores

**Última versão:** [v0.4.3-preview.1](https://github.com/gatesenman/zhizang/releases/tag/v0.4.3-preview.1) (pré-lançamento)

Zhizang: aplicação de ambiente de trabalho de gestão local de conhecimentos e marcadores

## Capturas de ecrã

![Bancada e pré-visualização de página local](docs/screenshots/工作台与本机网页预览-验收截图.webp)

*Bancada e pré-visualização de página local*

![Bancada e notas](docs/screenshots/mainline-0.3.0/主线验收-工作台与笔记.webp)

*Bancada e notas*

![Esquema escuro](docs/layout-polish/screenshots/暗色布局.webp)

*Esquema escuro*

![Lista de largura completa](docs/layout-polish/screenshots/全宽列表.webp)

*Lista de largura completa*

![Definições e diretório de dados](docs/screenshots/设置与数据目录-0.2验收.webp)

*Definições e diretório de dados*

![Assistente da primeira execução](docs/screenshots/首次运行向导-0.2验收.webp)

*Assistente da primeira execução*

## Funcionalidades

- **Gestão de marcadores**: vistas de lista e de cartões, pesquisa de texto integral FTS5, árvore de categorias, etiquetas coloridas, estrela / ler mais tarde / afixar, reciclagem, classificação por arrastar, ações em lote, menu de contexto e paleta de comandos (Ctrl+K).
- **Funções de IA**: captura automática de título / descrição / ícone; geração automática de descrições, etiquetas e categorias (compatível com OpenAI, com predefinições DeepSeek / Tongyi / Zhipu e chave personalizada); um painel de IA à direita para pesquisa em linguagem natural (sem chave, passa à pesquisa por palavras).
- **Arquivo / importação**: um arquivo estático completo de um sítio (corpo e imagens embutidas como data URI, legível sem ligação), importação colando ligações em lote, importação e exportação HTML / JSON / CSV / YAML, deteção de ligações mortas, deteção e fusão de duplicados, pastas inteligentes e um mapa de calor das estatísticas de visitas.
- **Funções comerciais**: licenciamento por código de ativação com associação ao dispositivo e um período de graça offline, sincronização na nuvem, um portal pago para comprar códigos em linha e um backend configurável (as políticas de pagamento, correio e início de sessão são substituíveis).
- ---

## Requisitos

Ver `.env.example`. Itens principais:

| Variável | Descrição |
| --- | --- |
| `PORT` | Porta do backend (predefinição 3001) |
| `DATABASE_URL` | Cadeia de ligação Postgres; se não for definida, usa-se SQLite |
| `JWT_SECRET` | Segredo de autenticação; tem de ser alterado em produção |
| `LICENSE_PRIVATE_KEY_PATH` / `LICENSE_PUBLIC_KEY_PATH` | Caminhos das chaves RS256 da licença |
| `PORTAL_URL` / `PUBLIC_BASE_URL` | Endereços públicos |
| `NEXT_PUBLIC_API_BASE` | Endereço com que o portal chega ao backend (injetado na compilação) |

Se os canais de pagamento / correio forem deixados vazios, usa-se um caminho local de simulação / consola para percorrer primeiro o fluxo e preencher as credenciais depois.

## Instalação

```bash
pnpm install
cp .env.example .env   # alterar conforme necessário
```

## Contribuir

Issues e pull requests são bem-vindos. Se o repositório incluir CONTRIBUTING.md, SECURITY.md ou CODE_OF_CONDUCT.md, siga esses documentos.

## Licença

Este repositório não inclui um ficheiro LICENSE, pelo que a licença não está especificada.
