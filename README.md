# Frameboard

Estúdio visual **local-first** de storyboard infinito, revisão de assets (2D, 3D, renders, UI, concept art, spritesheets) e redlining projetado para colaboração **Humano ↔ Agente de IA**.

O Frameboard funciona como uma CLI externa ao seu projeto (similar a `vite` ou `eslint`): você não copia o código dele para dentro do seu jogo ou app — basta executá-lo na raiz do projeto alvo.

---

## 1. Como usar em qualquer projeto

### Depois de publicado no npm (para compartilhar com amigos)
Entre na pasta do projeto e rode:

```bash
cd ~/projetos/meu-jogo
npx frameboard
```

O Frameboard automaticamente:
1. Usa a pasta atual (`process.cwd()`) como raiz do projeto.
2. Lê `frameboard.config.json` se existir (caso contrário, usa defaults e já funciona).
3. Sobe o estúdio em **`http://localhost:4173`**, listando os assets do projeto e salvando boards em `docs/boards/`.

### Uso local na sua máquina (antes de publicar no npm)
Registre o comando `frameboard` globalmente uma única vez apontando para o repositório local:

```bash
cd ~/workspace/frameboard
npm link
```

A partir daí, em **qualquer** projeto da sua máquina (ex.: Edenfall), rode apenas:

```bash
cd ~/workspace/game
frameboard
```

E acesse **`http://localhost:4173`**.

*(Sem `npm link`, você pode rodar `node /caminho/para/frameboard/bin/cli.mjs` de dentro da pasta do projeto.)*

### Flags CLI disponíveis
Flags sobrescrevem os valores do `frameboard.config.json`:

```bash
frameboard --root ./meu-jogo --title "Meu Jogo" --author "Guilherme" --assets Assets/Art,docs/refs --boards docs/boards --rendering pixel --port 4173
```

---

## 2. Como desenvolver o próprio Frameboard (HMR)

Quando você estiver editando o código React/Tailwind do Frameboard e quiser testar ao vivo com os dados de um projeto real (ex.: `~/workspace/game`):

**Terminal 1 — Servidor local (API + `/repo` lendo o projeto alvo):**
```bash
cd ~/workspace/frameboard
node bin/cli.mjs --dev --root ~/workspace/game
```

**Terminal 2 — Frontend Vite com HMR:**
```bash
cd ~/workspace/frameboard
npm run dev:web
```

Acesse **`http://localhost:5173`** (o Vite faz proxy automático de `/api` e `/repo` para `http://127.0.0.1:4173`).

### Build de produção
Antes de testar via `frameboard` (`http://localhost:4173`) ou publicar no npm:

```bash
npm run build
```

Isso executa `tsc --noEmit && vite build` e gera o bundle estático em `dist/web/`.

---

## 3. Referência do `frameboard.config.json`

Arquivo opcional colocado na raiz do projeto alvo.

**Ordem de precedência:** `defaults internos` → `frameboard.config.json` → `variável PORT / flags CLI`.

### Schema completo

| Campo | Tipo | Padrão | Descrição |
| :--- | :--- | :--- | :--- |
| `title` | `string` | Nome da pasta raiz | Título exibido na topbar e na aba do navegador. |
| `author` | `string` | `"Human"` | Nome exibido nas tags das notas humanas (`role: "human"`) e no cabeçalho do `_context.md` exportado. |
| `boardsDir` | `string` | `"docs/boards"` | Caminho relativo à raiz onde ficam os arquivos `<id>.json` e a subpasta `_snapshots/`. |
| `assetsDirs` | `string[]` | `["."]` | Lista de pastas relativas à raiz escaneadas pelo Asset Picker. Se omitido ou vazio, escaneia a raiz ignorando pastas de build/engine. |
| `defaultRendering` | `"smooth" \| "pixel"` | `"smooth"` | Modo padrão de renderização para novos cards de imagem (`"smooth"` para 3D/renders/UI/concept art; `"pixel"` para pixel art sem suavização). Pode ser sobrescrito por board ou por card. |
| `autoDetectSpritesheet` | `boolean` | `false` | Se `true`, o checkbox "Auto-detectar spritesheet animado" no Asset Picker começa marcado (detecta grades `64x64` e `128x128` em PNGs). |
| `port` | `number` | `4173` | Porta HTTP local do servidor. |

### Exemplo — Projeto 2D Pixel Art (Unity / Godot)
```json
{
  "title": "EDENFALL",
  "author": "Guilherme",
  "boardsDir": "docs/boards",
  "assetsDirs": ["Assets/Art"],
  "defaultRendering": "pixel",
  "autoDetectSpritesheet": true,
  "port": 4173
}
```

### Exemplo — Projeto 3D / Concept Art / UI (Unreal / Unity 3D / Geral)
```json
{
  "title": "Project Atlas",
  "author": "Ana",
  "boardsDir": "docs/boards",
  "assetsDirs": ["Content/Concepts", "docs/screenshots", "UI/Mockups"],
  "defaultRendering": "smooth",
  "autoDetectSpritesheet": false,
  "port": 4173
}
```

### Pastas ignoradas automaticamente no scanner de assets
Mesmo quando `assetsDirs` é `["."]`, o servidor ignora:
`node_modules`, `.git`, `dist`, `build`, `Library`, `Temp`, `Obj`, `Logs`, `UserSettings`, `Intermediate`, `Saved`, `Binaries`, `DerivedDataCache`, `.godot`, `.import`, `.next`, `.vite`, `.turbo`, `_snapshots` e qualquer diretório oculto (iniciado com `.`).

---

## 4. Guia para LLMs e Agentes de IA

Esta seção documenta exatamente como uma LLM (AGY, Codex, Claude Code, Cursor, etc.) deve **ler** e **modificar** a configuração e os boards do Frameboard dentro de um projeto.

### 4.1. Como a LLM deve ler e editar `frameboard.config.json`
- **Leitura**: abra `<root>/frameboard.config.json` para descobrir onde estão os boards (`boardsDir`, padrão `docs/boards`), quais pastas contêm assets (`assetsDirs`) e quem é o autor humano (`author`).
- **Modificação segura**:
  - Use sempre caminhos **relativos à raiz do projeto** com `/` (nunca caminhos absolutos da máquina ou `..` saindo da raiz — o servidor bloqueia path traversal).
  - Ao adicionar novas pastas de referência (ex.: `docs/concepts`, `Assets/Renders`), apenas inclua no array `assetsDirs`.
  - Mantenha `defaultRendering` como `"pixel"` apenas para jogos pixel art; para 3D, renders, UI ou misto, use `"smooth"`.
  - **Não** adicione chaves inventadas esperando efeito no servidor — apenas os 7 campos documentados na Seção 3 são lidos por `server/config.mjs`.
  - Após editar `frameboard.config.json`, o usuário precisa reiniciar o processo `frameboard` para a nova configuração entrar em vigor.

### 4.2. Manipulação em tempo real por LLMs (CLI + API Granular + SSE)

**Prefira sempre a CLI ou a API granular em vez de ler/reescrever o `<id>.json` inteiro.**
- Se o servidor `frameboard` estiver aberto no navegador, cada comando atualiza o canvas **ao vivo via SSE (`GET /api/events`)** sem precisar recarregar a página e sem conflito com o auto-save.
- Se o servidor estiver fechado, a CLI aplica a alteração direto no arquivo JSON (`"mode": "offline"`).

#### Subcomandos CLI (saída 100% JSON para fácil parsing)
```bash
# 1. Ler resumo enxuto (economiza ~80% de tokens vs JSON completo)
frameboard summary fase1_eden

# 2. Adicionar nota do agente já posicionada e conectada a um card específico
frameboard note add fase1_eden \
  --target spr_santa \
  --title "Frame 3 · Silhueta" \
  --text "O manto desloca 2px para a esquerda no frame 3." \
  --arrow-label "revisar"

# 3. Adicionar nota dentro de uma seção (auto-posicionada sem sobrepor cards)
frameboard note add fase1_eden \
  --section sec_boss \
  --role decision \
  --title "Aprovado" \
  --text "Velocidade 1x validada."

# 4. Adicionar imagem/sprite ou editar/remover qualquer card
frameboard card add fase1_eden --type image --section sec_comp --title "Teste B" --src Assets/Art/teste.png
frameboard card patch fase1_eden note_abc123 --text "Texto corrigido"
frameboard card delete fase1_eden note_abc123

# 5. Conectar ou remover setas
frameboard arrow add fase1_eden --from note_abc123 --to spr_santa --label "ref" --dashed
frameboard arrow delete fase1_eden arr_xyz789
```

#### Endpoints HTTP correspondentes (`http://127.0.0.1:4173`)
- `GET /api/events` — stream SSE em tempo real (`card:added`, `card:updated`, `card:deleted`, `arrow:added`, `arrow:deleted`, `board:created`).
- `GET /api/boards/:id/summary` — resumo compacto do board (sem pontos brutos de `strokes`).
- `POST /api/boards/:id/cards` — cria card (`sectionId` ou `targetCardId` posicionam automaticamente).
- `PATCH /api/boards/:id/cards/:cardId` — atualiza campos parciais do card.
- `DELETE /api/boards/:id/cards/:cardId` — remove card e suas setas.
- `POST /api/boards/:id/arrows` / `DELETE /api/boards/:id/arrows/:arrowId`.

### 4.3. Como a LLM deve ler o feedback humano exportado
Quando o humano clica em **Exportar p/ Agente**, o Frameboard grava dois arquivos em `<boardsDir>`:
1. **`<boardsDir>/_snapshots/<id>_context.md`** — resumo em Markdown organizado por seção (notas humanas, pendências, decisões, notas do agente e cards marcados com redline).
2. **`<boardsDir>/<id>.json`** — estado completo no disco.

### 4.4. Schema do board (`<boardsDir>/<id>.json`) para referência

```json
{
  "id": "meu_board",
  "title": "Revisão da Fase 1",
  "description": "Resumo do objetivo do board",
  "groundTile": "Assets/Art/Environment/ground.png",
  "rendering": "pixel",
  "viewport": { "x": 100, "y": 100, "zoom": 0.75 },
  "cards": [
    {
      "id": "sec_1",
      "type": "section",
      "title": "01 · Personagens",
      "shortTitle": "Personagens",
      "subtitle": "Revisão de silhueta e animação",
      "x": 0, "y": 0, "w": 900, "h": 520
    },
    {
      "id": "img_1",
      "type": "image",
      "title": "Concept Art Principal",
      "src": "docs/concepts/hero.png",
      "bg": "dark",
      "rendering": "smooth",
      "caption": "Versão aprovada de paleta",
      "x": 40, "y": 80, "w": 320, "h": 240
    },
    {
      "id": "spr_1",
      "type": "sprite",
      "title": "Hero Walk",
      "src": "Assets/Art/hero_walk.png",
      "cellW": 64, "cellH": 64, "frames": 6, "rows": 4, "row": 0, "fps": 8,
      "bg": "ground",
      "rendering": "pixel",
      "x": 400, "y": 80, "w": 220, "h": 240
    },
    {
      "id": "note_agent_1",
      "type": "note",
      "role": "agent",
      "title": "Sugestão de ajuste",
      "text": "O frame 3 tem um salto vertical de 2px na linha East.",
      "x": 650, "y": 80, "w": 240, "h": 150
    }
  ],
  "arrows": [
    { "id": "arr_1", "from": "note_agent_1", "to": "spr_1", "label": "revisar", "dashed": true }
  ],
  "strokes": []
}
```

**Regras ao editar `<id>.json` como LLM:**
- Preserve `id` único para cada card/arrow/stroke.
- `src` e `groundTile` devem ser caminhos relativos à raiz do projeto (sem prefixo `/repo/`).
- Notas criadas pelo agente devem usar `"role": "agent"` (ou `"decision"` quando registrar algo já aprovado pelo humano) — nunca sobrescreva nem apague notas `"human"` ou `"strokes"` sem pedido explícito.
- Para colocar cards dentro de uma seção, posicione `x, y` dentro do retângulo `(section.x .. section.x + section.w, section.y .. section.y + section.h)`.

### 4.5. Snippet pronto para o `AGENTS.md` / `CLAUDE.md` do seu projeto

```markdown
## Revisão Visual com Frameboard
- Configuração do board: `frameboard.config.json` (boards em `docs/boards/`).
- Para inspecionar o board sem carregar o JSON inteiro, rode `frameboard summary <board_id>` (ou leia `docs/boards/_snapshots/<board_id>_context.md`).
- Para adicionar notas, cards ou setas em tempo real (atualiza o navegador via SSE se aberto), use `frameboard note add <board_id> ...`, `frameboard card patch ...` ou `frameboard arrow add ...`.
- Notas criadas por agentes devem usar `--role agent` e nunca sobrescrever notas `human` nem `strokes` existentes.
```
