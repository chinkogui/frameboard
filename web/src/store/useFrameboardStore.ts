import { create } from 'zustand';
import {
  createBoardApi,
  createOrGetSessionApi,
  createThreadApi,
  deleteThreadApi,
  exportBoardApi,
  fetchAssets,
  fetchBoard,
  fetchBoards,
  fetchConfig,
  patchThreadApi,
  replyThreadApi,
  saveBoardApi,
} from '../api/client';
import type {
  AppConfig,
  Arrow,
  Board,
  BoardCardData,
  BoardSummary,
  BoardThread,
  NoteCard,
  NoteRole,
  ProjectAsset,
  SessionInfo,
  Stroke,
  ThemeMode,
  ThreadAnchor,
  ThreadStatus,
  ToolType,
  Viewport,
} from '../types/board';

interface HistorySnapshot {
  cards: BoardCardData[];
  arrows: Arrow[];
  strokes: Stroke[];
}

interface FrameboardState {
  config: AppConfig;
  boards: BoardSummary[];
  board: Board | null;
  assets: ProjectAsset[] | null;

  tool: ToolType;
  penColor: string;
  selectedId: string | null;
  arrowSourceId: string | null;
  globalPlaying: boolean;
  theme: ThemeMode;
  dirty: boolean;
  toast: string | null;
  hint: string | null;

  undoStack: string[];
  redoStack: string[];

  inspectorCardId: string | null;
  assetPickerOpen: boolean;

  threadDrawerOpen: boolean;
  activeThreadId: string | null;
  draftThreadAnchor: ThreadAnchor | null;
  session: SessionInfo | null;

  bootstrap: () => Promise<void>;
  loadBoardList: (selectId?: string | null) => Promise<void>;
  loadBoard: (id: string) => Promise<void>;
  createBoard: (id: string, title?: string) => Promise<void>;
  saveBoard: (silent?: boolean) => Promise<void>;
  exportForAgent: () => Promise<void>;
  loadAssets: () => Promise<void>;

  setTool: (tool: ToolType) => void;
  setPenColor: (color: string) => void;
  setSelectedId: (id: string | null) => void;
  toggleGlobalPlaying: () => void;
  toggleTheme: () => void;
  showToast: (msg: string) => void;
  setHint: (msg: string | null) => void;

  setViewport: (viewport: Viewport) => void;
  focusRect: (
    x: number,
    y: number,
    w: number,
    h: number,
    viewportWidth: number,
    viewportHeight: number,
    padding?: number
  ) => void;
  fitAll: (viewportWidth: number, viewportHeight: number) => void;

  pushUndo: () => void;
  undo: () => void;
  redo: () => void;

  addCard: (card: BoardCardData) => void;
  addNoteAtCenter: (
    viewportWidth: number,
    viewportHeight: number,
    role?: NoteRole,
    title?: string,
    text?: string
  ) => void;
  updateCard: (id: string, patch: Partial<BoardCardData>, recordUndo?: boolean) => void;
  moveCards: (moves: Array<{ id: string; x: number; y: number }>) => void;
  deleteCard: (id: string) => void;

  handleArrowClick: (cardId: string) => void;
  addArrow: (arrow: Arrow) => void;
  deleteArrow: (id: string) => void;

  addStroke: (stroke: Stroke) => void;
  deleteStroke: (id: string) => void;

  openInspector: (cardId: string) => void;
  closeInspector: () => void;
  openAssetPicker: () => void;
  closeAssetPicker: () => void;

  openThreadDrawer: (threadId?: string | null) => void;
  closeThreadDrawer: () => void;
  startDraftThread: (anchor: ThreadAnchor) => void;
  cancelDraftThread: () => void;
  createThread: (anchor: ThreadAnchor, text: string, title?: string) => Promise<BoardThread | null>;
  replyToThread: (threadId: string, text: string) => Promise<BoardThread | null>;
  setThreadStatus: (threadId: string, status: ThreadStatus) => Promise<void>;
  deleteThread: (threadId: string) => Promise<void>;
  ensureSession: (regenerate?: boolean) => Promise<SessionInfo | null>;

  applyRemoteCardAdded: (boardId: string, card: BoardCardData, arrow?: Arrow | null) => void;
  applyRemoteCardUpdated: (boardId: string, card: BoardCardData) => void;
  applyRemoteCardDeleted: (boardId: string, cardId: string) => void;
  applyRemoteArrowAdded: (boardId: string, arrow: Arrow) => void;
  applyRemoteArrowDeleted: (boardId: string, arrowId: string) => void;
  applyRemoteThreadAdded: (boardId: string, thread: BoardThread) => void;
  applyRemoteThreadUpdated: (boardId: string, thread: BoardThread) => void;
  applyRemoteThreadDeleted: (boardId: string, threadId: string) => void;
  applyRemoteSessionStatus: (session: SessionInfo) => void;
}

const DEFAULT_CONFIG: AppConfig = {
  title: 'Frameboard',
  author: 'Human',
  boardsDir: 'docs/boards',
  assetsDirs: ['.'],
  defaultRendering: 'smooth',
  autoDetectSpritesheet: false,
};

let autoSaveTimer: ReturnType<typeof setTimeout> | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function scheduleAutoSave(get: () => FrameboardState) {
  if (autoSaveTimer) clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(() => {
    void get().saveBoard(true);
  }, 2500);
}

function getToolHint(tool: ToolType): string | null {
  if (tool === 'arrow') return 'Clique no card de origem e depois no card de destino (Esc cancela)';
  if (tool === 'pen') return 'Desenhe livremente sobre qualquer card (ex: X vermelho ou círculo)';
  if (tool === 'eraser') return 'Clique sobre um risco ou seta para apagar';
  if (tool === 'comment') return 'Clique em qualquer ponto do canvas ou card para abrir uma thread (Esc cancela)';
  return null;
}

export const useFrameboardStore = create<FrameboardState>((set, get) => ({
  config: DEFAULT_CONFIG,
  boards: [],
  board: null,
  assets: null,

  tool: 'select',
  penColor: '#e11d48',
  selectedId: null,
  arrowSourceId: null,
  globalPlaying: true,
  theme: 'light',
  dirty: false,
  toast: null,
  hint: null,

  undoStack: [],
  redoStack: [],

  inspectorCardId: null,
  assetPickerOpen: false,

  threadDrawerOpen: false,
  activeThreadId: null,
  draftThreadAnchor: null,
  session: null,

  bootstrap: async () => {
    try {
      const config = await fetchConfig();
      document.title = `${config.title} · Frameboard`;
      set({ config });
    } catch {
      // keep default config
    }
    await get().loadBoardList();
  },

  loadBoardList: async (selectId = null) => {
    const boards = await fetchBoards();
    set({ boards });
    const target = selectId || boards[0]?.id || null;
    if (target) {
      await get().loadBoard(target);
    } else {
      set({ board: null });
    }
  },

  loadBoard: async (id: string) => {
    const board = await fetchBoard(id);
    if (!board.viewport) board.viewport = { x: 80, y: 80, zoom: 0.75 };
    if (!board.cards) board.cards = [];
    if (!board.arrows) board.arrows = [];
    if (!board.strokes) board.strokes = [];
    if (!board.threads) board.threads = [];
    set({
      board,
      undoStack: [],
      redoStack: [],
      dirty: false,
      selectedId: null,
      arrowSourceId: null,
      activeThreadId: null,
      draftThreadAnchor: null,
    });
    void get().ensureSession(false);
  },

  createBoard: async (id: string, title?: string) => {
    const created = await createBoardApi(id, title || id);
    await get().loadBoardList(created.id);
    get().showToast(`Board '${created.id}' criado`);
  },

  saveBoard: async (silent = false) => {
    const { board, config } = get();
    if (!board) return;
    if (autoSaveTimer) {
      clearTimeout(autoSaveTimer);
      autoSaveTimer = null;
    }
    try {
      await saveBoardApi(board);
      set({ dirty: false });
      if (!silent) {
        get().showToast(`Board '${board.id}' salvo em ${config.boardsDir}/`);
      }
    } catch {
      get().showToast('Erro ao salvar board');
    }
  },

  exportForAgent: async () => {
    const { board } = get();
    if (!board) return;
    if (autoSaveTimer) {
      clearTimeout(autoSaveTimer);
      autoSaveTimer = null;
    }
    try {
      const data = await exportBoardApi(board);
      set({ dirty: false });
      get().showToast(`Exportado! Resumo em ${data.contextPath}`);
    } catch {
      get().showToast('Erro ao exportar contexto');
    }
  },

  loadAssets: async () => {
    if (get().assets !== null) return;
    try {
      const assets = await fetchAssets();
      set({ assets });
    } catch {
      get().showToast('Erro ao listar assets do projeto');
    }
  },

  setTool: (tool) =>
    set({
      tool,
      arrowSourceId: null,
      hint: getToolHint(tool),
    }),

  setPenColor: (penColor) =>
    set({
      penColor,
      tool: 'pen',
      arrowSourceId: null,
      hint: getToolHint('pen'),
    }),

  setSelectedId: (selectedId) => set({ selectedId }),

  toggleGlobalPlaying: () => set((s) => ({ globalPlaying: !s.globalPlaying })),

  toggleTheme: () =>
    set((s) => {
      const next: ThemeMode = s.theme === 'dark' ? 'light' : 'dark';
      document.body.dataset.theme = next;
      return { theme: next };
    }),

  showToast: (msg) => {
    set({ toast: msg });
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => set({ toast: null }), 2600);
  },

  setHint: (hint) => set({ hint }),

  setViewport: (viewport) =>
    set((s) => (s.board ? { board: { ...s.board, viewport } } : s)),

  focusRect: (x, y, w, h, viewportWidth, viewportHeight, padding = 60) => {
    const { board } = get();
    if (!board) return;
    const zoomX = (viewportWidth - padding * 2) / Math.max(w, 100);
    const zoomY = (viewportHeight - padding * 2) / Math.max(h, 100);
    const zoom = Math.min(1.35, Math.max(0.18, Math.min(zoomX, zoomY)));
    const viewport: Viewport = {
      zoom,
      x: viewportWidth / 2 - (x + w / 2) * zoom,
      y: viewportHeight / 2 - (y + h / 2) * zoom,
    };
    set({ board: { ...board, viewport } });
  },

  fitAll: (viewportWidth, viewportHeight) => {
    const { board } = get();
    if (!board || board.cards.length === 0) return;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const c of board.cards) {
      minX = Math.min(minX, c.x);
      minY = Math.min(minY, c.y);
      maxX = Math.max(maxX, c.x + c.w);
      maxY = Math.max(maxY, c.y + c.h);
    }
    get().focusRect(minX, minY, maxX - minX, maxY - minY, viewportWidth, viewportHeight, 70);
  },

  pushUndo: () => {
    const { board, undoStack } = get();
    if (!board) return;
    const snapshot: HistorySnapshot = {
      cards: board.cards,
      arrows: board.arrows,
      strokes: board.strokes,
    };
    const nextStack = [...undoStack, JSON.stringify(snapshot)];
    if (nextStack.length > 40) nextStack.shift();
    set({ undoStack: nextStack, redoStack: [], dirty: true });
    scheduleAutoSave(get);
  },

  undo: () => {
    const { board, undoStack, redoStack } = get();
    if (!board || undoStack.length === 0) return;
    const currentSnapshot: HistorySnapshot = {
      cards: board.cards,
      arrows: board.arrows,
      strokes: board.strokes,
    };
    const prevRaw = undoStack[undoStack.length - 1];
    const prev = JSON.parse(prevRaw) as HistorySnapshot;
    set({
      board: { ...board, cards: prev.cards, arrows: prev.arrows, strokes: prev.strokes },
      undoStack: undoStack.slice(0, -1),
      redoStack: [...redoStack, JSON.stringify(currentSnapshot)],
      dirty: true,
    });
    scheduleAutoSave(get);
  },

  redo: () => {
    const { board, undoStack, redoStack } = get();
    if (!board || redoStack.length === 0) return;
    const currentSnapshot: HistorySnapshot = {
      cards: board.cards,
      arrows: board.arrows,
      strokes: board.strokes,
    };
    const nextRaw = redoStack[redoStack.length - 1];
    const next = JSON.parse(nextRaw) as HistorySnapshot;
    set({
      board: { ...board, cards: next.cards, arrows: next.arrows, strokes: next.strokes },
      undoStack: [...undoStack, JSON.stringify(currentSnapshot)],
      redoStack: redoStack.slice(0, -1),
      dirty: true,
    });
    scheduleAutoSave(get);
  },

  addCard: (card) => {
    const { board } = get();
    if (!board) return;
    get().pushUndo();
    set({
      board: { ...board, cards: [...board.cards, card] },
      selectedId: card.id,
      dirty: true,
    });
    scheduleAutoSave(get);
  },

  addNoteAtCenter: (viewportWidth, viewportHeight, role = 'human', title = '', text = '') => {
    const { board } = get();
    if (!board) return;
    const vp = board.viewport;
    const cx = (viewportWidth / 2 - vp.x) / vp.zoom;
    const cy = (viewportHeight / 2 - vp.y) / vp.zoom;
    const card: NoteCard = {
      id: uid('note'),
      type: 'note',
      role,
      title:
        title ||
        (role === 'human'
          ? 'Ideia / Feedback'
          : role === 'todo'
            ? 'Polimento'
            : 'Nota do Agente'),
      text,
      x: Math.round(cx - 130),
      y: Math.round(cy - 75),
      w: 260,
      h: 155,
    };
    get().addCard(card);
  },

  updateCard: (id, patch, recordUndo = false) => {
    const { board } = get();
    if (!board) return;
    if (recordUndo) get().pushUndo();
    set({
      board: {
        ...board,
        cards: board.cards.map((c) => (c.id === id ? ({ ...c, ...patch } as BoardCardData) : c)),
      },
      dirty: true,
    });
    scheduleAutoSave(get);
  },

  moveCards: (moves) => {
    const { board } = get();
    if (!board || moves.length === 0) return;
    const map = new Map(moves.map((m) => [m.id, m]));
    set({
      board: {
        ...board,
        cards: board.cards.map((c) => {
          const m = map.get(c.id);
          return m ? ({ ...c, x: m.x, y: m.y } as BoardCardData) : c;
        }),
      },
      dirty: true,
    });
    scheduleAutoSave(get);
  },

  deleteCard: (id) => {
    const { board, selectedId } = get();
    if (!board) return;
    get().pushUndo();
    set({
      board: {
        ...board,
        cards: board.cards.filter((c) => c.id !== id),
        arrows: board.arrows.filter((a) => a.from !== id && a.to !== id),
      },
      selectedId: selectedId === id ? null : selectedId,
      dirty: true,
    });
    scheduleAutoSave(get);
  },

  handleArrowClick: (cardId) => {
    const { arrowSourceId, board } = get();
    if (!board) return;
    if (!arrowSourceId) {
      set({
        arrowSourceId: cardId,
        hint: 'Agora clique no card de destino para completar a seta',
      });
      return;
    }
    if (arrowSourceId === cardId) {
      set({ arrowSourceId: null, hint: getToolHint('arrow') });
      return;
    }
    get().pushUndo();
    const arrow: Arrow = {
      id: uid('arr'),
      from: arrowSourceId,
      to: cardId,
      label: '',
    };
    set({
      board: { ...board, arrows: [...board.arrows, arrow] },
      arrowSourceId: null,
      tool: 'select',
      hint: null,
      dirty: true,
    });
    scheduleAutoSave(get);
  },

  addArrow: (arrow) => {
    const { board } = get();
    if (!board) return;
    set({
      board: { ...board, arrows: [...board.arrows, arrow] },
      dirty: true,
    });
    scheduleAutoSave(get);
  },

  deleteArrow: (id) => {
    const { board } = get();
    if (!board) return;
    get().pushUndo();
    set({
      board: { ...board, arrows: board.arrows.filter((a) => a.id !== id) },
      dirty: true,
    });
    scheduleAutoSave(get);
  },

  addStroke: (stroke) => {
    const { board } = get();
    if (!board) return;
    get().pushUndo();
    set({
      board: { ...board, strokes: [...board.strokes, stroke] },
      dirty: true,
    });
    scheduleAutoSave(get);
  },

  deleteStroke: (id) => {
    const { board } = get();
    if (!board) return;
    get().pushUndo();
    set({
      board: { ...board, strokes: board.strokes.filter((s) => s.id !== id) },
      dirty: true,
    });
    scheduleAutoSave(get);
  },

  openInspector: (cardId) => set({ inspectorCardId: cardId }),
  closeInspector: () => set({ inspectorCardId: null }),
  openAssetPicker: () => {
    set({ assetPickerOpen: true });
    void get().loadAssets();
  },
  closeAssetPicker: () => set({ assetPickerOpen: false }),

  openThreadDrawer: (threadId = null) =>
    set((s) => ({
      threadDrawerOpen: true,
      activeThreadId: threadId !== undefined ? threadId : s.activeThreadId,
      draftThreadAnchor: threadId ? null : s.draftThreadAnchor,
    })),

  closeThreadDrawer: () =>
    set({
      threadDrawerOpen: false,
      activeThreadId: null,
      draftThreadAnchor: null,
    }),

  startDraftThread: (anchor) =>
    set({
      threadDrawerOpen: true,
      activeThreadId: null,
      draftThreadAnchor: anchor,
      tool: 'select',
      hint: null,
    }),

  cancelDraftThread: () => set({ draftThreadAnchor: null }),

  createThread: async (anchor, text, title = '') => {
    const { board, config } = get();
    if (!board || !text.trim()) return null;
    try {
      const res = await createThreadApi(board.id, {
        anchor,
        text: text.trim(),
        title: title.trim() || undefined,
        role: 'human',
        author: config.author,
      });
      set((s) => {
        if (!s.board || s.board.id !== board.id) return s;
        const exists = s.board.threads.some((t) => t.id === res.thread.id);
        const threads = exists
          ? s.board.threads.map((t) => (t.id === res.thread.id ? res.thread : t))
          : [...s.board.threads, res.thread];
        return {
          board: { ...s.board, threads },
          activeThreadId: res.thread.id,
          draftThreadAnchor: null,
          threadDrawerOpen: true,
        };
      });
      return res.thread;
    } catch {
      get().showToast('Erro ao criar thread');
      return null;
    }
  },

  replyToThread: async (threadId, text) => {
    const { board, config } = get();
    if (!board || !text.trim()) return null;
    try {
      const res = await replyThreadApi(board.id, threadId, {
        text: text.trim(),
        role: 'human',
        author: config.author,
      });
      set((s) => {
        if (!s.board || s.board.id !== board.id) return s;
        return {
          board: {
            ...s.board,
            threads: s.board.threads.map((t) => (t.id === res.thread.id ? res.thread : t)),
          },
        };
      });
      return res.thread;
    } catch {
      get().showToast('Erro ao enviar resposta');
      return null;
    }
  },

  setThreadStatus: async (threadId, status) => {
    const { board } = get();
    if (!board) return;
    try {
      const res = await patchThreadApi(board.id, threadId, { status });
      set((s) => {
        if (!s.board || s.board.id !== board.id) return s;
        return {
          board: {
            ...s.board,
            threads: s.board.threads.map((t) => (t.id === res.thread.id ? res.thread : t)),
          },
        };
      });
      get().showToast(status === 'resolved' ? 'Thread resolvida' : 'Thread reaberta');
    } catch {
      get().showToast('Erro ao atualizar thread');
    }
  },

  deleteThread: async (threadId) => {
    const { board, activeThreadId } = get();
    if (!board) return;
    try {
      await deleteThreadApi(board.id, threadId);
      set((s) => {
        if (!s.board || s.board.id !== board.id) return s;
        return {
          board: {
            ...s.board,
            threads: s.board.threads.filter((t) => t.id !== threadId),
          },
          activeThreadId: activeThreadId === threadId ? null : activeThreadId,
        };
      });
    } catch {
      get().showToast('Erro ao remover thread');
    }
  },

  ensureSession: async (regenerate = false) => {
    const { board } = get();
    if (!board) return null;
    try {
      const res = await createOrGetSessionApi(board.id, regenerate);
      set({ session: res.session });
      return res.session;
    } catch {
      return null;
    }
  },

  applyRemoteCardAdded: (boardId, card, arrow) => {
    const { board } = get();
    if (!board || board.id !== boardId) return;
    const exists = board.cards.some((c) => c.id === card.id);
    const nextCards = exists
      ? board.cards.map((c) => (c.id === card.id ? card : c))
      : [...board.cards, card];
    const nextArrows =
      arrow && !board.arrows.some((a) => a.id === arrow.id)
        ? [...board.arrows, arrow]
        : board.arrows;
    set({ board: { ...board, cards: nextCards, arrows: nextArrows } });
    get().showToast(`Atualizado ao vivo: +${card.title || card.id}`);
  },

  applyRemoteCardUpdated: (boardId, card) => {
    const { board } = get();
    if (!board || board.id !== boardId) return;
    set({
      board: {
        ...board,
        cards: board.cards.map((c) => (c.id === card.id ? card : c)),
      },
    });
  },

  applyRemoteCardDeleted: (boardId, cardId) => {
    const { board, selectedId } = get();
    if (!board || board.id !== boardId) return;
    set({
      board: {
        ...board,
        cards: board.cards.filter((c) => c.id !== cardId),
        arrows: board.arrows.filter((a) => a.from !== cardId && a.to !== cardId),
      },
      selectedId: selectedId === cardId ? null : selectedId,
    });
  },

  applyRemoteArrowAdded: (boardId, arrow) => {
    const { board } = get();
    if (!board || board.id !== boardId) return;
    if (board.arrows.some((a) => a.id === arrow.id)) return;
    set({ board: { ...board, arrows: [...board.arrows, arrow] } });
  },

  applyRemoteArrowDeleted: (boardId, arrowId) => {
    const { board } = get();
    if (!board || board.id !== boardId) return;
    set({
      board: {
        ...board,
        arrows: board.arrows.filter((a) => a.id !== arrowId),
      },
    });
  },

  applyRemoteThreadAdded: (boardId, thread) => {
    const { board } = get();
    if (!board || board.id !== boardId) return;
    const exists = board.threads.some((t) => t.id === thread.id);
    const threads = exists
      ? board.threads.map((t) => (t.id === thread.id ? thread : t))
      : [...board.threads, thread];
    set({ board: { ...board, threads } });
    const last = thread.messages[thread.messages.length - 1];
    if (last?.role === 'agent') {
      get().showToast(`Nova thread do Agente: ${thread.title || last.text.slice(0, 36)}`);
    }
  },

  applyRemoteThreadUpdated: (boardId, thread) => {
    const { board } = get();
    if (!board || board.id !== boardId) return;
    const exists = board.threads.some((t) => t.id === thread.id);
    const threads = exists
      ? board.threads.map((t) => (t.id === thread.id ? thread : t))
      : [...board.threads, thread];
    set({ board: { ...board, threads } });
    const last = thread.messages[thread.messages.length - 1];
    if (last?.role === 'agent') {
      get().showToast(`Agente respondeu na thread: ${thread.title || thread.id}`);
    }
  },

  applyRemoteThreadDeleted: (boardId, threadId) => {
    const { board, activeThreadId } = get();
    if (!board || board.id !== boardId) return;
    set({
      board: {
        ...board,
        threads: board.threads.filter((t) => t.id !== threadId),
      },
      activeThreadId: activeThreadId === threadId ? null : activeThreadId,
    });
  },

  applyRemoteSessionStatus: (session) => {
    const { board } = get();
    if (!board || session.boardId !== board.id) return;
    set({ session });
  },
}));
