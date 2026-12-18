import { useEffect, useRef } from 'react';
import { AssetPickerModal } from './components/asset-picker/AssetPickerModal';
import { CanvasViewport } from './components/canvas/CanvasViewport';
import { AnimationInspectorModal } from './components/inspector/AnimationInspectorModal';
import { SessionPopover } from './components/session/SessionPopover';
import { BoardThreadPanel } from './components/threads/ThreadDrawer';
import { Topbar } from './components/topbar/Topbar';
import { Toolbar } from './components/ui/Toolbar';
import { useLiveSync } from './hooks/useLiveSync';
import { useFrameboardStore } from './store/useFrameboardStore';
import type { SectionCard, ThreadAnchor } from './types/board';

const PEN_SWATCHES = [
  { color: '#e11d48', title: 'Vermelho (X / Revisar)' },
  { color: '#d97706', title: 'Âmbar (Polir)' },
  { color: '#16a34a', title: 'Verde (Aprovado)' },
  { color: '#2563eb', title: 'Azul (Nota)' },
];

export function App() {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  useLiveSync();

  const config = useFrameboardStore((s) => s.config);
  const boards = useFrameboardStore((s) => s.boards);
  const board = useFrameboardStore((s) => s.board);
  const tool = useFrameboardStore((s) => s.tool);
  const penColor = useFrameboardStore((s) => s.penColor);
  const globalPlaying = useFrameboardStore((s) => s.globalPlaying);
  const dirty = useFrameboardStore((s) => s.dirty);
  const canUndo = useFrameboardStore((s) => s.undoStack.length > 0);
  const canRedo = useFrameboardStore((s) => s.redoStack.length > 0);
  const threadDrawerOpen = useFrameboardStore((s) => s.threadDrawerOpen);

  const bootstrap = useFrameboardStore((s) => s.bootstrap);
  const loadBoard = useFrameboardStore((s) => s.loadBoard);
  const createBoard = useFrameboardStore((s) => s.createBoard);
  const saveBoard = useFrameboardStore((s) => s.saveBoard);
  const exportForAgent = useFrameboardStore((s) => s.exportForAgent);
  const setTool = useFrameboardStore((s) => s.setTool);
  const setPenColor = useFrameboardStore((s) => s.setPenColor);
  const toggleGlobalPlaying = useFrameboardStore((s) => s.toggleGlobalPlaying);
  const toggleTheme = useFrameboardStore((s) => s.toggleTheme);
  const setViewport = useFrameboardStore((s) => s.setViewport);
  const focusRect = useFrameboardStore((s) => s.focusRect);
  const fitAll = useFrameboardStore((s) => s.fitAll);
  const addNoteAtCenter = useFrameboardStore((s) => s.addNoteAtCenter);
  const openAssetPicker = useFrameboardStore((s) => s.openAssetPicker);
  const openThreadDrawer = useFrameboardStore((s) => s.openThreadDrawer);
  const closeThreadDrawer = useFrameboardStore((s) => s.closeThreadDrawer);
  const undo = useFrameboardStore((s) => s.undo);
  const redo = useFrameboardStore((s) => s.redo);

  const getViewportSize = () => {
    const rect = viewportRef.current?.getBoundingClientRect();
    return {
      width: rect?.width || window.innerWidth,
      height: rect?.height || window.innerHeight - 52,
    };
  };

  useEffect(() => {
    void bootstrap().then(() => {
      setTimeout(() => {
        const { width, height } = getViewportSize();
        useFrameboardStore.getState().fitAll(width, height);
      }, 60);
    });
  }, [bootstrap]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const editing = target?.tagName === 'TEXTAREA' || target?.tagName === 'INPUT';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void useFrameboardStore.getState().saveBoard(false);
        return;
      }
      if (editing) return;

      const store = useFrameboardStore.getState();
      const key = e.key.toLowerCase();

      if ((e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
      } else if ((e.ctrlKey || e.metaKey) && key === 'y') {
        e.preventDefault();
        store.redo();
      } else if (key === 'v') {
        store.setTool('select');
      } else if (key === 'h') {
        store.setTool('pan');
      } else if (key === 'p') {
        store.setTool('pen');
      } else if (key === 'a') {
        store.setTool('arrow');
      } else if (key === 'c') {
        store.setTool('comment');
      } else if (key === 'e') {
        store.setTool('eraser');
      } else if (key === 'n') {
        const { width, height } = getViewportSize();
        store.addNoteAtCenter(width, height, 'human');
      } else if (key === 't') {
        const { width, height } = getViewportSize();
        store.addNoteAtCenter(width, height, 'todo');
      } else if (key === 'f') {
        const { width, height } = getViewportSize();
        store.fitAll(width, height);
      } else if (e.key === 'Escape') {
        store.setTool('select');
        store.closeInspector();
        store.closeAssetPicker();
        store.closeThreadDrawer();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && store.selectedId) {
        store.deleteCard(store.selectedId);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const sections = (board?.cards || []).filter(
    (c): c is SectionCard => c.type === 'section'
  );
  const openThreadCount = (board?.threads || []).filter((t) => t.status === 'open').length;
  const zoomPercent = Math.round((board?.viewport?.zoom ?? 0.75) * 100);

  const focusAnchor = (anchor: ThreadAnchor) => {
    const { width, height } = getViewportSize();
    const effectiveWidth = Math.max(320, width - 370);
    if (anchor.type === 'card') {
      const card = board?.cards.find((c) => c.id === anchor.cardId);
      if (card) {
        focusRect(card.x, card.y, card.w, card.h, effectiveWidth, height, 80);
      }
      return;
    }
    focusRect(anchor.x - 160, anchor.y - 120, 320, 240, effectiveWidth, height, 60);
  };

  const handleNewBoard = () => {
    const name = window.prompt('ID do novo board (ex: level1_review, ui_flow):');
    if (!name) return;
    void createBoard(name.trim(), name.trim());
  };

  return (
    <div className="h-full w-full overflow-hidden bg-canvas text-ink">
      <Topbar>
        <Topbar.Left>
          <Topbar.Brand title={config.title} />
          <select
            value={board?.id || ''}
            onChange={(e) => {
              void loadBoard(e.target.value).then(() => {
                setTimeout(() => {
                  const { width, height } = getViewportSize();
                  useFrameboardStore.getState().fitAll(width, height);
                }, 40);
              });
            }}
            title="Selecionar board"
            className="h-8 max-w-[200px] rounded-lg border border-border bg-surface-subtle px-2 text-xs font-semibold text-ink outline-none focus:border-accent"
          >
            {boards.length === 0 && <option value="">Sem boards</option>}
            {boards.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title || b.id}
              </option>
            ))}
          </select>
          <Topbar.Button title="Criar novo board" onClick={handleNewBoard}>
            + Novo
          </Topbar.Button>
        </Topbar.Left>

        <Topbar.Center>
          <Topbar.SectionPills
            sections={sections}
            onFocus={(s) => {
              const { width, height } = getViewportSize();
              focusRect(s.x, s.y, s.w, s.h, width, height, 50);
            }}
          />
        </Topbar.Center>

        <Topbar.Right>
          <SessionPopover />
          <Topbar.Button
            title="Abrir painel de threads"
            onClick={() => (threadDrawerOpen ? closeThreadDrawer() : openThreadDrawer(null))}
          >
            💬 {openThreadCount}
          </Topbar.Button>
          <Topbar.Button
            title="Pausar/Retomar animações"
            onClick={toggleGlobalPlaying}
          >
            {globalPlaying ? '⏸ Anim' : '▶ Anim'}
          </Topbar.Button>
          <Topbar.Button
            title="Enquadrar tudo (F)"
            onClick={() => {
              const { width, height } = getViewportSize();
              fitAll(width, height);
            }}
          >
            Enquadrar
          </Topbar.Button>
          <button
            type="button"
            title="Clique para 100%"
            onClick={() => {
              if (!board) return;
              setViewport({ ...board.viewport, zoom: 1 });
            }}
            className="h-8 cursor-pointer rounded-lg border border-border bg-surface-subtle px-2 text-[11px] font-bold text-ink-muted hover:text-ink"
          >
            {zoomPercent}%
          </button>
          <Topbar.Button title="Alternar tema claro/escuro" onClick={toggleTheme}>
            ☀/☾
          </Topbar.Button>
          <Topbar.Button
            variant="secondary"
            title="Salvar board (Ctrl+S)"
            onClick={() => void saveBoard(false)}
          >
            {dirty ? 'Salvar *' : 'Salvar'}
          </Topbar.Button>
          <Topbar.Button
            variant="primary"
            title="Salvar e gerar resumo em Markdown para o agente"
            onClick={() => void exportForAgent()}
          >
            Exportar p/ Agente
          </Topbar.Button>
        </Topbar.Right>
      </Topbar>

      <CanvasViewport viewportRef={viewportRef} />

      <Toolbar>
        <Toolbar.Group>
          <Toolbar.Button
            icon="↖"
            label="Mover"
            title="Selecionar e mover (V)"
            active={tool === 'select'}
            onClick={() => setTool('select')}
          />
          <Toolbar.Button
            icon="✋"
            label="Tela"
            title="Arrastar tela (H ou segure Espaço)"
            active={tool === 'pan'}
            onClick={() => setTool('pan')}
          />
        </Toolbar.Group>

        <Toolbar.Separator />

        <Toolbar.Group>
          <Toolbar.Button
            icon="✎"
            label="Riscar"
            title="Riscar / Redline (P)"
            active={tool === 'pen'}
            onClick={() => setTool('pen')}
          />
          <Toolbar.Swatches
            colors={PEN_SWATCHES}
            activeColor={penColor}
            onSelect={setPenColor}
          />
          <Toolbar.Button
            icon="↗"
            label="Seta"
            title="Conectar dois cards com seta (A)"
            active={tool === 'arrow'}
            onClick={() => setTool('arrow')}
          />
          <Toolbar.Button
            icon="💬"
            label="Thread"
            title="Abrir thread em qualquer ponto do canvas (C)"
            active={tool === 'comment'}
            onClick={() => setTool('comment')}
          />
          <Toolbar.Button
            icon="⌫"
            label="Apagar"
            title="Apagar risco ou seta (E)"
            active={tool === 'eraser'}
            onClick={() => setTool('eraser')}
          />
        </Toolbar.Group>

        <Toolbar.Separator />

        <Toolbar.Group>
          <Toolbar.Button
            icon={<span className="text-pink-600 dark:text-pink-400">✎</span>}
            label="Nota"
            title={`Nova nota de ${config.author} (N)`}
            onClick={() => {
              const { width, height } = getViewportSize();
              addNoteAtCenter(width, height, 'human');
            }}
          />
          <Toolbar.Button
            icon={<span className="text-amber-600 dark:text-amber-400">★</span>}
            label="Polir"
            title="Novo item de polimento (T)"
            onClick={() => {
              const { width, height } = getViewportSize();
              addNoteAtCenter(width, height, 'todo');
            }}
          />
          <Toolbar.Button
            icon="＋"
            label="Asset"
            title="Adicionar imagem ou spritesheet do projeto"
            onClick={openAssetPicker}
          />
        </Toolbar.Group>

        <Toolbar.Separator />

        <Toolbar.Group>
          <Toolbar.Button
            icon="↶"
            title="Desfazer (Ctrl+Z)"
            disabled={!canUndo}
            onClick={undo}
          />
          <Toolbar.Button
            icon="↷"
            title="Refazer (Ctrl+Y)"
            disabled={!canRedo}
            onClick={redo}
          />
        </Toolbar.Group>
      </Toolbar>

      <BoardThreadPanel onFocusAnchor={focusAnchor} />
      <AnimationInspectorModal />
      <AssetPickerModal getViewportSize={getViewportSize} />
    </div>
  );
}
