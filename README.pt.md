# zhizang

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · **Português** · [Русский](README.ru.md)

Zhizang: aplicação de ambiente de trabalho de gestão local de conhecimentos e marcadores

**Última versão:** [v0.4.3-preview.1](https://github.com/gatesenman/zhizang/releases/tag/v0.4.3-preview.1) (pré-lançamento)

## Capturas de ecrã

![Espaço de trabalho: árvore de categorias, tabela compacta e pré-visualização da página](docs/screenshots/v1.0/01-workbench-preview.webp)

*Espaço de trabalho: árvore de categorias, tabela compacta e pré-visualização da página, com resultados da organização automática e notas*

| | |
| --- | --- |
| ![Vista de cartões](docs/screenshots/v1.0/02-card-view.webp)<br>*Vista de cartões com capas e espaços reservados* | ![Vista de tabela](docs/screenshots/v1.0/03-table-view.webp)<br>*Vista de tabela compacta* |
| ![Tema escuro](docs/screenshots/v1.0/04-dark-theme.webp)<br>*Tema escuro* | ![Grafo de conhecimento](docs/screenshots/v1.0/05-knowledge-graph.webp)<br>*Grafo de conhecimento com etiquetas e cores por categoria* |
| ![A necessitar de atenção](docs/screenshots/v1.0/06-needs-attention.webp)<br>*A necessitar de atenção: falhas de obtenção e ligações inválidas* | ![Atividade em segundo plano](docs/screenshots/v1.0/07-activity-panel.webp)<br>*Atividade em segundo plano: enriquecimento, verificação de ligações e sincronização* |
| ![Definições](docs/screenshots/v1.0/08-settings.webp)<br>*Definições* | ![Assistente da primeira execução](docs/screenshots/v1.0/09-first-run-wizard.webp)<br>*Assistente da primeira execução* |

## Funcionalidades

- **Espaço de trabalho de ambiente de trabalho**: barra de título personalizada com menu da aplicação; três painéis redimensionáveis (barra lateral / lista / pré-visualização) que guardam o tamanho e a posição da janela; vistas de cartões e tabela compacta; temas claro, escuro e conforme o sistema; definições, grafo de conhecimento e estatísticas em vistas separadas.
- **Teclado e menus de contexto**: menus de clique direito em marcadores, categorias e etiquetas; navegação com setas, Enter, Delete, F2 e Shift+F10; paleta de comandos (Ctrl+K) e lista de atalhos (Ctrl+/).
- **Gestão de marcadores**: pesquisa de texto integral FTS5, árvore de categorias, etiquetas coloridas, estrela / ler mais tarde / afixar, reciclagem, organização por arrastar e largar e ações em lote em todos os resultados filtrados. A lista virtualizada permite percorrer 20.000+ marcadores sem paginação.
- **Anular**: eliminações, movimentos, etiquetagem em lote e alterações de estrela ou estado de leitura podem ser anuladas pela notificação ou com Ctrl+Z (últimos 20 passos).
- **Captura rápida**: tabuleiro do sistema, atalho global (Ctrl+Alt+S por predefinição, configurável) para guardar a ligação da área de transferência e possibilidade de largar uma ligação na janela; inclui também a extensão do navegador e o servidor MCP.
- **Organização automática**: obtenção automática de título / descrição / ícone / capa; a IA gera descrições, etiquetas e categorias (compatível com OpenAI, com predefinições DeepSeek / Tongyi / Zhipu e chaves personalizadas). Sem chave de API, as regras de sites integradas, as regras próprias e os marcadores semelhantes continuam a atribuir categorias e etiquetas. Os resultados têm a marca «auto» e podem ser aceites ou revertidos.
- **Estado das ligações**: as falhas de obtenção são repetidas automaticamente (1 min, 5 min, 30 min, 2 h, 12 h). A vista «A necessitar de atenção» reúne ligações com falha, inválidas ou redirecionadas e permite repetir, substituir por uma ligação Web Archive ou usar o URL redirecionado em lote.
- **Estado em segundo plano**: a barra de estado mostra o progresso do enriquecimento (pausa / retoma), da verificação de ligações e os erros de sincronização; o painel de atividade lista erros recentes e permite repetir cada item.
- **Grafo de conhecimento e pesquisa semântica**: nós etiquetados com cores por categoria ou domínio e destaque dos nós vizinhos ao passar o cursor; é possível abrir um marcador ou filtrar por etiqueta / categoria ao clicar. As incorporações provêm de um modelo local, de uma API ou de uma alternativa TF-IDF e são todas guardadas localmente.
- **Arquivo / importação**: arquivo estático completo de uma página (legível offline), importação colando ligações em lote, importação e exportação HTML / JSON / CSV / YAML, deteção e fusão de duplicados, pastas inteligentes e mapa de calor de visitas.
- **Funções comerciais**: licenças por código de ativação com associação ao dispositivo e período de tolerância offline, sincronização na nuvem, portal pago para comprar códigos online e backend configurável (políticas de pagamento / correio / canais de início de sessão substituíveis).
- **Qualidade**: testes unitários e teste de fumo Playwright que controla a janela real do Electron em CI (xvfb).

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

## Executar e testar a aplicação de ambiente de trabalho

```bash
pnpm --filter @zhicang/shared build
pnpm dev:desktop                              # modo de desenvolvimento

pnpm --filter @zhicang/desktop test           # testes unitários
pnpm --filter @zhicang/desktop build
pnpm --filter @zhicang/desktop test:e2e       # teste de fumo da aplicação com Playwright
xvfb-run -a pnpm --filter @zhicang/desktop test:e2e   # Linux sem interface gráfica
```

## Contribuir

Issues e pull requests são bem-vindos. Se o repositório incluir CONTRIBUTING.md, SECURITY.md ou CODE_OF_CONDUCT.md, siga esses documentos.

## Licença

Este projeto está licenciado sob a licença MIT. Consulte o ficheiro [LICENSE](LICENSE).

## Verificar atualizações

- **Versão atual**: consulte `package.json` / `VERSION` neste repositório ou a caixa de diálogo «Sobre» da aplicação.
- **Versão mais recente**: abra [GitHub Releases](https://github.com/gatesenman/zhizang/releases/latest) ou selecione **Ajuda → Verificar atualizações…** na aplicação de ambiente de trabalho.
- **Atualização**: a aplicação instalada pode transferir e abrir o instalador da versão mais recente; numa cópia do código-fonte, execute `git pull` e reinstale conforme a documentação.
- **Verificação na linha de comandos (opcional)**:

```bash
curl -s https://api.github.com/repos/gatesenman/zhizang/releases/latest | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('tag_name'), d.get('html_url'))"
```
