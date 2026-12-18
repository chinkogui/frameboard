# AGENTS.md — Frameboard

Este documento define o propósito, a arquitetura, os contratos de integração e os padrões obrigatórios de código do **Frameboard** para qualquer agente ou colaborador trabalhando neste repositório.

---

## 1. O que é o Frameboard e para que ele serve

O **Frameboard** é um estúdio visual **local-first** de storyboard infinito, revisão de assets e redlining projetado especificamente para o fluxo de colaboração **Humano ↔ Agente de IA** em projetos de jogos (2D, 3D, pixel art, concept art, renders, UI) e projetos visuais em geral.

### Problemas que ele resolve
1. **Revisão visual contextualizada**: permite organizar imagens, renders, prints, spritesheets animados e notas em um canvas infinito com seções e setas de relação.
2. **Feedback espacial (Redline)**: o humano pode riscar diretamente sobre assets (círculos, X vermelhos, marcações) e criar notas tipadas (`human`, `todo`, `decision`, `agent`).
3. **Inspeção de animação e mídia**: inclui um *Animation Inspector* para spritesheets (frame-a-frame, scrubber, velocidade, direções, fundo configurável) e suporte a renderização `smooth` (3D/UI/concept) ou `pixel` (pixel art) por card/board.
4. **Ponte estruturada para Agentes**: o botão **Exportar p/ Agente** persiste o estado do board em JSON e gera um resumo estruturado em Markdown (`_snapshots/<id>_context.md`) agrupado por seção, tipo de nota e cards marcados com redline — pronto para ser lido por AGY, Codex, Claude Code ou qualquer agente local.

---

## 2. Como funciona a integração em projetos de terceiros

O Frameboard é distribuído como pacote CLI agnóstico (`npx frameboard`) e opera sempre sobre o diretório de trabalho atual (`process.cwd()`) ou sobre `--root <dir>`.

### Configuração (`frameboard.config.json` ou flags CLI)
Qualquer projeto pode criar um `frameboard.config.json` na raiz (opcional):

```json
{
  "title": "Meu Jogo",
  "author": "Guilherme",
  "boardsDir": "docs/boards",
  "assetsDirs": ["Assets/Art", "docs/concepts"],
  "defaultRendering": "smooth",
  "autoDetectSpritesheet": false,
  "port": 4173
}
```

Flags CLI equivalentes (sobrescrevem o arquivo de config):
- `--root <path>`: diretório raiz do projeto alvo (padrão: `process.cwd()`)
- `--boards <path>`: pasta onde os boards `.json` e `_snapshots/` são salvos (padrão: `docs/boards`)
- `--assets <path[,path2]>`: uma ou mais pastas para listar assets (padrão: raiz do projeto ignorando pastas de build/engine)
- `--port <number>`: porta HTTP local (padrão: `4173`, ou env `PORT`)
- `--title <string>`: título exibido na topbar (padrão: nome da pasta raiz)
- `--author <string>`: rótulo das notas humanas no board e no Markdown exportado (padrão: `Human`)
- `--rendering <smooth|pixel>`: modo padrão de renderização de imagens (padrão: `smooth`)

### Pastas ignoradas automaticamente no scanner de assets
`node_modules`, `.git`, `dist`, `build`, `Library`, `Temp`, `Obj`, `Logs`, `UserSettings`, `Intermediate`, `Saved`, `Binaries`, `DerivedDataCache`, `.godot`, `.import`, `.next`, `.vite`, `.turbo`, `_snapshots`.

### Endpoints da API local (incluindo Tempo Real / LLM)
- `GET /api/config` — retorna a configuração resolvida para o frontend (`title`, `author`, `boardsDir`, `assetsDirs`, `defaultRendering`, `autoDetectSpritesheet`).
- `GET /api/events` — stream **SSE (`Server-Sent Events`)** em tempo real; emite `card:added`, `card:updated`, `card:deleted`, `arrow:added`, `arrow:deleted`, `thread:added`, `thread:updated`, `thread:deleted`, `session:status` e `board:created` para o navegador atualizar o canvas sem reload e sem conflito de auto-save.
- `GET /api/boards` / `POST /api/boards` — lista ou cria boards.
- `GET /api/boards/:id` / `PUT /api/boards/:id` — lê ou salva um board JSON completo (`PUT` preserva `threads` existentes para evitar conflitos com respostas concorrentes).
- `GET /api/boards/:id/summary` — resumo enxuto do board (seções, cards, setas, redlines e threads abertas, **sem** os pontos brutos de `strokes`) otimizado para LLMs economizarem tokens.
- `POST /api/boards/:id/cards` — adiciona 1 card com auto-posicionamento opcional (`sectionId` ou `targetCardId`, criando seta tracejada automaticamente quando `targetCardId` é informado) e dispara SSE.
- `PATCH /api/boards/:id/cards/:cardId` — atualiza apenas os campos alterados de um card e dispara SSE.
- `DELETE /api/boards/:id/cards/:cardId` — remove card + setas e threads ancoradas ao card e dispara SSE.
- `POST /api/boards/:id/arrows` / `DELETE /api/boards/:id/arrows/:arrowId` — cria ou remove seta e dispara SSE.
- `GET/POST /api/boards/:id/threads`, `POST /api/boards/:id/threads/:threadId/messages`, `PATCH/DELETE /api/boards/:id/threads/:threadId` — ciclo completo de threads (ancoradas em card ou ponto `(x, y)`) com histórico de mensagens, resolução e notificação imediata para a sessão pareada.
- `POST /api/sessions`, `GET /api/sessions/:code/status`, `GET /api/sessions/:code/wait` — pareamento de sessão em tempo real com fila de eventos e long-polling para acordar agentes locais.
- `POST /api/boards/:id/export` — salva o board e gera `<boardsDir>/_snapshots/<id>_context.md`.
- `GET /api/assets` — lista imagens (`.png`, `.gif`, `.webp`, `.jpg`, `.jpeg`, `.svg`) com dimensões PNG quando aplicável.
- `GET /repo/*` — serve arquivos estáticos de dentro do `root` alvo com proteção estrita contra path traversal.

### Subcomandos CLI para LLMs (`bin/cli.mjs` + `server/cliCommands.mjs`)
- `frameboard summary <boardId>`
- `frameboard note add <boardId> --title "..." --text "..." [--role agent|decision|todo|human] [--section <secId>] [--target <cardId>]`
- `frameboard card <add|patch|delete> <boardId> [cardId] [flags]`
- `frameboard arrow <add|delete> <boardId> [arrowId] [flags]`
- `frameboard thread <open|reply|resolve|reopen|list|delete> <boardId> [threadId] [flags]`
- `frameboard listen <sessionCode> [--timeout <seconds>]` — aguarda em long-polling eventos de threads vindos do board pareado.
- Todos batem automaticamente na API local se o servidor estiver rodando (`mode: "live"` → atualiza o navegador via SSE) ou aplicam direto no JSON se o servidor estiver offline (`mode: "offline"`).

---

## 3. Arquitetura do Repositório

```text
frameboard/
  AGENTS.md               # Este guia
  package.json            # CLI bin + scripts dev/build (zero runtime dependencies!)
  bin/
    cli.mjs               # Entry point CLI: parse de flags + frameboard.config.json
  server/
    server.mjs            # Servidor HTTP local (Node puro)
    config.mjs            # Resolução de config (defaults < config file < CLI flags)
    assets.mjs            # Walker de assets agnóstico de engine + leitor de header PNG
    markdown.mjs          # Exportador _context.md agnóstico
  web/                    # Frontend React + Vite + TypeScript + Zustand + Tailwind v4
    index.html
    src/
      main.tsx
      App.tsx
      styles/theme.css    # Tailwind v4 (@import "tailwindcss", @theme inline, dark/light)
      types/board.ts      # Contratos TypeScript de Board, Card, Arrow, Stroke, AppConfig
      api/client.ts       # Client HTTP tipado
      store/              # Zustand stores (boardStore, uiStore)
      hooks/              # Hooks de teclado, animação e gestos
      components/
        ui/               # Primitivos reutilizáveis em Compound Components (Modal, Toolbar, Panel)
        topbar/           # Topbar em Compound Components
        canvas/           # Viewport, World, Cards (Section, Image, Sprite, Note), Arrows, Strokes
        inspector/        # AnimationInspectorModal em Compound Components
        asset-picker/     # AssetPickerModal em Compound Components
  dist/web/               # Build estático gerado pelo Vite (empacotado no npm)
```

---

## 4. Padrões Obrigatórios de Engenharia & React

### 4.1. React — Regras Obrigatórias
1. **Prefira sempre Compound Components**:
   - Componentes de UI estruturais e compostos **DEVEM** ser modelados como *Compound Components* (ex.: `Modal` com `Modal.Header`, `Modal.Body`, `Modal.Footer`; `Toolbar` com `Toolbar.Group`, `Toolbar.Button`, `Toolbar.Separator`, `Toolbar.Swatches`; `BoardCard` com `BoardCard.Header`, `BoardCard.Media`, `BoardCard.Controls`, `BoardCard.Caption`, `BoardCard.ResizeHandle`; `Topbar` com `Topbar.Section`, `Topbar.Brand`, `Topbar.Action`).
   - Use Context interno quando subcomponentes precisarem compartilhar estado implícito (ex.: `onClose` no `Modal`, `card` e `isSelected` no `BoardCard`) para evitar *prop drilling* e APIs monolíticas cheias de props booleanas.
   - Exporte o componente raiz anexando os subcomponentes via `Object.assign(Root, { Header, Body, ... })`.
2. **TypeScript estrito**:
   - Sem `any` implícito ou casts preguiçosos. Tipar todos os payloads de API, schemas de `Board` e seletores do Zustand.
3. **Estado com Zustand**:
   - Use seletores granulares (`useBoardStore((s) => s.tool)`) para evitar re-renders desnecessários no canvas.
   - Interações de alta frequência (pan/zoom, arrastar card, desenhar redline, loop de spritesheet) devem priorizar fluidez a 60fps usando refs/rAF durante o gesto e sincronizando com a store de forma limpa.
   - Histórico de Undo/Redo gerenciado na store com limite de pilha.
4. **Estilização com Tailwind CSS v4**:
   - Toda estilização usa utilitários Tailwind v4 e os tokens semânticos definidos em `web/src/styles/theme.css` (`bg-canvas`, `bg-surface`, `text-ink`, `border-border`, `bg-accent`, `bg-note-human-bg`, etc.).
   - Temas claro e escuro funcionam via `[data-theme="light" | "dark"]` + `@theme inline` + `@custom-variant dark`.
   - Evite hardcodar cores hex de tema nos componentes TSX (exceção: paleta explícita de cores de redline/setas escolhidas pelo usuário).

### 4.2. CLI e Servidor (`bin/` e `server/`)
1. **Zero dependências de runtime**: `dependencies` no `package.json` deve permanecer vazio (`{}`). O servidor e a CLI usam apenas módulos nativos do Node (`node:http`, `node:fs/promises`, `node:path`, `node:url`).
2. **Segurança**: qualquer leitura de arquivo em `/repo/*` deve validar estritamente que o caminho resolvido está contido dentro do `root` configurado.
3. **Agnosticismo total**: nenhuma string, caminho ou asset específico de um jogo/projeto pode ser hardcoded no código-fonte.

---

## 5. Postura de Revisão
- Seja direto e honesto sobre trade-offs técnicos, performance de canvas e arquitetura React.
- Mantenha este `AGENTS.md` atualizado sempre que a arquitetura, o schema do board ou os padrões do projeto evoluírem.
