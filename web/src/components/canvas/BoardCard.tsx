import {
  createContext,
  useContext,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';
import { useFrameboardStore } from '../../store/useFrameboardStore';
import type { BoardCardData, BoardThread, CardBg } from '../../types/board';
import { resolveRepoUrl } from '../../api/client';

const EMPTY_THREADS: BoardThread[] = [];

interface BoardCardContextValue {
  card: BoardCardData;
  isSelected: boolean;
  isArrowSource: boolean;
  startDrag: (e: ReactMouseEvent, moveChildren?: boolean) => void;
  startResize: (e: ReactMouseEvent) => void;
}

const BoardCardContext = createContext<BoardCardContextValue | null>(null);

export function useBoardCardContext() {
  const ctx = useContext(BoardCardContext);
  if (!ctx) throw new Error('BoardCard subcomponents must be used inside <BoardCard>');
  return ctx;
}

interface BoardCardRootProps {
  card: BoardCardData;
  variant?: 'default' | 'section' | 'note-human' | 'note-agent' | 'note-todo' | 'note-decision';
  className?: string;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<NonNullable<BoardCardRootProps['variant']>, string> = {
  default: 'border-border bg-surface text-ink shadow-card',
  section: 'border-2 border-dashed border-section-border bg-section-bg text-ink',
  'note-human': 'border-note-human-border bg-note-human-bg text-note-human-ink shadow-card',
  'note-agent': 'border-note-agent-border bg-note-agent-bg text-note-agent-ink shadow-card',
  'note-todo': 'border-note-todo-border bg-note-todo-bg text-note-todo-ink shadow-card',
  'note-decision': 'border-note-decision-border bg-note-decision-bg text-note-decision-ink shadow-card',
};

function BoardCardRoot({
  card,
  variant = 'default',
  className = '',
  children,
}: BoardCardRootProps) {
  const tool = useFrameboardStore((s) => s.tool);
  const selectedId = useFrameboardStore((s) => s.selectedId);
  const arrowSourceId = useFrameboardStore((s) => s.arrowSourceId);
  const setSelectedId = useFrameboardStore((s) => s.setSelectedId);
  const handleArrowClick = useFrameboardStore((s) => s.handleArrowClick);

  const isSelected = selectedId === card.id;
  const isArrowSource = arrowSourceId === card.id;

  const startDrag = (e: ReactMouseEvent, moveChildren = false) => {
    const store = useFrameboardStore.getState();
    if (store.tool !== 'select' || e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'BUTTON' || target.tagName === 'TEXTAREA') {
      return;
    }
    e.stopPropagation();
    store.setSelectedId(card.id);

    const vp = store.board?.viewport || { x: 0, y: 0, zoom: 1 };
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = card.x;
    const origY = card.y;
    let moved = false;

    const childOrigins: Array<{ id: string; ox: number; oy: number }> = [];
    if (moveChildren && store.board) {
      for (const other of store.board.cards) {
        if (other.id === card.id || other.type === 'section') continue;
        if (
          other.x >= card.x &&
          other.x <= card.x + card.w &&
          other.y >= card.y &&
          other.y <= card.y + card.h
        ) {
          childOrigins.push({ id: other.id, ox: other.x, oy: other.y });
        }
      }
    }

    const onMove = (ev: MouseEvent) => {
      const dx = Math.round((ev.clientX - startX) / vp.zoom);
      const dy = Math.round((ev.clientY - startY) / vp.zoom);
      if (!moved && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
        useFrameboardStore.getState().pushUndo();
        moved = true;
      }
      if (!moved) return;
      const moves = [
        { id: card.id, x: origX + dx, y: origY + dy },
        ...childOrigins.map((ch) => ({ id: ch.id, x: ch.ox + dx, y: ch.oy + dy })),
      ];
      useFrameboardStore.getState().moveCards(moves);
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startResize = (e: ReactMouseEvent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const store = useFrameboardStore.getState();
    const vp = store.board?.viewport || { x: 0, y: 0, zoom: 1 };
    const startX = e.clientX;
    const startY = e.clientY;
    const origW = card.w;
    const origH = card.h;
    let resized = false;

    const onMove = (ev: MouseEvent) => {
      const dw = Math.round((ev.clientX - startX) / vp.zoom);
      const dh = Math.round((ev.clientY - startY) / vp.zoom);
      if (!resized && (Math.abs(dw) > 2 || Math.abs(dh) > 2)) {
        useFrameboardStore.getState().pushUndo();
        resized = true;
      }
      if (!resized) return;
      useFrameboardStore.getState().updateCard(card.id, {
        w: Math.max(140, origW + dw),
        h: Math.max(100, origH + dh),
      });
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleMouseDown = (e: ReactMouseEvent) => {
    if (card.type === 'section') return;
    if (tool === 'arrow') {
      e.stopPropagation();
      handleArrowClick(card.id);
      return;
    }
    if (tool === 'select') {
      setSelectedId(card.id);
    }
  };

  return (
    <BoardCardContext.Provider
      value={{ card, isSelected, isArrowSource, startDrag, startResize }}
    >
      <div
        data-card-id={card.id}
        onMouseDown={handleMouseDown}
        style={{
          left: card.x,
          top: card.y,
          width: card.w,
          height: card.h,
        }}
        className={`absolute flex flex-col overflow-hidden rounded-xl border transition-shadow ${
          VARIANT_CLASSES[variant]
        } ${isSelected ? 'ring-2 ring-accent' : ''} ${
          isArrowSource ? 'ring-2 ring-amber-500' : ''
        } ${className}`}
      >
        {children}
      </div>
    </BoardCardContext.Provider>
  );
}

function BoardCardHeader({
  moveChildren = false,
  className = '',
  children,
}: {
  moveChildren?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const { startDrag } = useBoardCardContext();
  return (
    <div
      onMouseDown={(e) => startDrag(e, moveChildren)}
      className={`flex shrink-0 cursor-grab items-center justify-between gap-2 border-b border-border/60 px-2.5 py-1.5 active:cursor-grabbing ${className}`}
    >
      {children}
    </div>
  );
}

function BoardCardTitle({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex min-w-0 flex-1 items-center gap-1.5 text-xs font-bold ${className}`}>
      {children}
    </div>
  );
}

function BoardCardActions({ children }: { children: ReactNode }) {
  const { card } = useBoardCardContext();
  const threads = useFrameboardStore((s) => s.board?.threads ?? EMPTY_THREADS);
  const openThreadDrawer = useFrameboardStore((s) => s.openThreadDrawer);
  const startDraftThread = useFrameboardStore((s) => s.startDraftThread);

  const cardThreads = threads.filter(
    (t) => t.status === 'open' && t.anchor.type === 'card' && t.anchor.cardId === card.id
  );
  const totalMessages = cardThreads.reduce((sum, t) => sum + t.messages.length, 0);
  const hasAgentReply = cardThreads.some(
    (t) => t.messages[t.messages.length - 1]?.role === 'agent'
  );

  return (
    <div className="flex shrink-0 items-center gap-1">
      {card.type !== 'section' &&
        (cardThreads.length > 0 ? (
          <button
            type="button"
            title={`Abrir thread deste card (${cardThreads.length} aberta${cardThreads.length > 1 ? 's' : ''})`}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              openThreadDrawer(cardThreads[0].id);
            }}
            className={`flex h-6 cursor-pointer items-center gap-1 rounded-full px-1.5 text-[10px] font-bold text-white transition hover:opacity-90 ${
              hasAgentReply ? 'bg-indigo-600' : 'bg-accent'
            }`}
          >
            <span>💬</span>
            <span>{totalMessages}</span>
          </button>
        ) : (
          <button
            type="button"
            title="Abrir thread neste card"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              startDraftThread({ type: 'card', cardId: card.id });
            }}
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[11px] text-ink-muted opacity-55 transition hover:bg-surface-subtle hover:text-ink hover:opacity-100"
          >
            💬
          </button>
        ))}
      {children}
    </div>
  );
}

function BoardCardIconButton({
  title,
  danger = false,
  onClick,
  children,
}: {
  title: string;
  danger?: boolean;
  onClick: (e: ReactMouseEvent) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onClick(e);
      }}
      className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-xs transition ${
        danger
          ? 'text-ink-muted hover:bg-rose-500/15 hover:text-rose-500'
          : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}

function BoardCardMedia({
  bg = 'dark',
  groundTile,
  onDoubleClick,
  children,
}: {
  bg?: CardBg;
  groundTile?: string;
  onDoubleClick?: () => void;
  children: ReactNode;
}) {
  const effectiveBg = bg === 'ground' && !groundTile ? 'checker' : bg;
  const bgClass =
    effectiveBg === 'checker'
      ? 'fb-checker'
      : effectiveBg === 'light'
        ? 'bg-[#f4f2ec]'
        : 'bg-[#18171e]';

  return (
    <div
      onDoubleClick={onDoubleClick}
      style={
        effectiveBg === 'ground' && groundTile
          ? {
              backgroundImage: `url(${resolveRepoUrl(groundTile)})`,
              backgroundRepeat: 'repeat',
            }
          : undefined
      }
      className={`relative flex min-h-0 flex-1 items-center justify-center overflow-hidden ${bgClass}`}
    >
      {children}
    </div>
  );
}

function BoardCardControls({ children }: { children: ReactNode }) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border/70 bg-surface-subtle px-2 py-1 text-[11px]">
      {children}
    </div>
  );
}

function BoardCardCaption({ children }: { children: ReactNode }) {
  return (
    <div className="shrink-0 border-t border-border/60 bg-surface px-2.5 py-1.5 text-[11px] leading-snug text-ink-muted">
      {children}
    </div>
  );
}

function BoardCardResizeHandle() {
  const { startResize } = useBoardCardContext();
  return (
    <div
      onMouseDown={startResize}
      title="Redimensionar"
      className="absolute right-0 bottom-0 h-3.5 w-3.5 cursor-nwse-resize opacity-40 hover:opacity-100"
      style={{
        background:
          'linear-gradient(135deg, transparent 50%, var(--fb-text-muted) 50%)',
      }}
    />
  );
}

export const BoardCard = Object.assign(BoardCardRoot, {
  Header: BoardCardHeader,
  Title: BoardCardTitle,
  Actions: BoardCardActions,
  IconButton: BoardCardIconButton,
  Media: BoardCardMedia,
  Controls: BoardCardControls,
  Caption: BoardCardCaption,
  ResizeHandle: BoardCardResizeHandle,
});
