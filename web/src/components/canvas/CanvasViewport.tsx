import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type RefObject,
} from 'react';
import { uid, useFrameboardStore } from '../../store/useFrameboardStore';
import type { Stroke } from '../../types/board';
import { ArrowsLayer } from './ArrowsLayer';
import { ImageCardItem } from './ImageCardItem';
import { NoteCardItem } from './NoteCardItem';
import { SectionCardItem } from './SectionCardItem';
import { SpriteCardItem } from './SpriteCardItem';
import { StrokesLayer } from './StrokesLayer';
import { ThreadsLayer } from './ThreadsLayer';

interface CanvasViewportProps {
  viewportRef: RefObject<HTMLDivElement | null>;
}

export function CanvasViewport({ viewportRef }: CanvasViewportProps) {
  const board = useFrameboardStore((s) => s.board);
  const tool = useFrameboardStore((s) => s.tool);
  const hint = useFrameboardStore((s) => s.hint);
  const toast = useFrameboardStore((s) => s.toast);
  const setViewport = useFrameboardStore((s) => s.setViewport);
  const setSelectedId = useFrameboardStore((s) => s.setSelectedId);
  const addStroke = useFrameboardStore((s) => s.addStroke);
  const startDraftThread = useFrameboardStore((s) => s.startDraftThread);

  const [spaceDown, setSpaceDown] = useState(false);
  const [panning, setPanning] = useState(false);
  const [draftStroke, setDraftStroke] = useState<Stroke | null>(null);
  const draftStrokeRef = useRef<Stroke | null>(null);
  const panStartRef = useRef<{ mx: number; my: number; vx: number; vy: number } | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setSpaceDown(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceDown(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const currentBoard = useFrameboardStore.getState().board;
      if (!currentBoard) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const vp = currentBoard.viewport;
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      const nextZoom = Math.min(2.6, Math.max(0.16, vp.zoom * factor));
      setViewport({
        x: mx - ((mx - vp.x) / vp.zoom) * nextZoom,
        y: my - ((my - vp.y) / vp.zoom) * nextZoom,
        zoom: nextZoom,
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [setViewport, viewportRef]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (panStartRef.current) {
        const currentBoard = useFrameboardStore.getState().board;
        if (!currentBoard) return;
        const ps = panStartRef.current;
        setViewport({
          ...currentBoard.viewport,
          x: ps.vx + (e.clientX - ps.mx),
          y: ps.vy + (e.clientY - ps.my),
        });
        return;
      }

      if (draftStrokeRef.current && viewportRef.current) {
        const currentBoard = useFrameboardStore.getState().board;
        if (!currentBoard) return;
        const rect = viewportRef.current.getBoundingClientRect();
        const vp = currentBoard.viewport;
        const pt = {
          x: (e.clientX - rect.left - vp.x) / vp.zoom,
          y: (e.clientY - rect.top - vp.y) / vp.zoom,
        };
        const pts = draftStrokeRef.current.points;
        const last = pts[pts.length - 1];
        if (Math.hypot(pt.x - last.x, pt.y - last.y) >= 3) {
          const updated: Stroke = {
            ...draftStrokeRef.current,
            points: [...pts, pt],
          };
          draftStrokeRef.current = updated;
          setDraftStroke(updated);
        }
      }
    };

    const onUp = () => {
      if (panStartRef.current) {
        panStartRef.current = null;
        setPanning(false);
      }
      if (draftStrokeRef.current) {
        const completed = draftStrokeRef.current;
        draftStrokeRef.current = null;
        setDraftStroke(null);
        if (completed.points.length >= 2) {
          addStroke(completed);
        }
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [addStroke, setViewport, viewportRef]);

  const handleMouseDown = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (!board || !viewportRef.current) return;
    const isMiddle = e.button === 1;
    const shouldPan = isMiddle || spaceDown || tool === 'pan';

    if (shouldPan) {
      e.preventDefault();
      setPanning(true);
      panStartRef.current = {
        mx: e.clientX,
        my: e.clientY,
        vx: board.viewport.x,
        vy: board.viewport.y,
      };
      return;
    }

    if (tool === 'comment' && e.button === 0) {
      e.preventDefault();
      const rect = viewportRef.current.getBoundingClientRect();
      const vp = board.viewport;
      const x = Math.round((e.clientX - rect.left - vp.x) / vp.zoom);
      const y = Math.round((e.clientY - rect.top - vp.y) / vp.zoom);
      startDraftThread({ type: 'point', x, y });
      return;
    }

    if (tool === 'pen' && e.button === 0) {
      e.preventDefault();
      const rect = viewportRef.current.getBoundingClientRect();
      const vp = board.viewport;
      const pt = {
        x: (e.clientX - rect.left - vp.x) / vp.zoom,
        y: (e.clientY - rect.top - vp.y) / vp.zoom,
      };
      const stroke: Stroke = {
        id: uid('str'),
        color: useFrameboardStore.getState().penColor,
        width: 4,
        points: [pt],
      };
      draftStrokeRef.current = stroke;
      setDraftStroke(stroke);
      return;
    }

    if (tool === 'select' && e.target === e.currentTarget) {
      setSelectedId(null);
    }
  };

  const vp = board?.viewport || { x: 80, y: 80, zoom: 0.75 };
  const gridSize = 24 * vp.zoom;

  const cursorClass = panning
    ? 'cursor-grabbing'
    : spaceDown || tool === 'pan'
      ? 'cursor-grab'
      : tool === 'pen' || tool === 'arrow' || tool === 'comment'
        ? 'cursor-crosshair'
        : 'cursor-default';

  const sections = (board?.cards || []).filter((c) => c.type === 'section');
  const contentCards = (board?.cards || []).filter((c) => c.type !== 'section');

  return (
    <main
      ref={viewportRef}
      onMouseDown={handleMouseDown}
      style={{
        backgroundSize: `${gridSize}px ${gridSize}px`,
        backgroundPosition: `${vp.x}px ${vp.y}px`,
      }}
      className={`fb-dot-grid relative mt-[52px] h-[calc(100vh-52px)] w-full overflow-hidden bg-canvas ${cursorClass}`}
    >
      {board ? (
        <div
          style={{
            transform: `translate(${vp.x}px, ${vp.y}px) scale(${vp.zoom})`,
            transformOrigin: '0 0',
          }}
          className="absolute top-0 left-0 h-0 w-0"
        >
          <div className="absolute top-0 left-0">
            {sections.map((s) => (
              <SectionCardItem key={s.id} card={s} />
            ))}
          </div>

          <ArrowsLayer />

          <div className="absolute top-0 left-0">
            {contentCards.map((c) => {
              if (c.type === 'note') return <NoteCardItem key={c.id} card={c} />;
              if (c.type === 'sprite') return <SpriteCardItem key={c.id} card={c} />;
              if (c.type === 'image') return <ImageCardItem key={c.id} card={c} />;
              return null;
            })}
          </div>

          <StrokesLayer draftStroke={draftStroke} />
          <ThreadsLayer />
        </div>
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-center">
          <p className="text-base font-bold text-ink">Nenhum board aberto ainda</p>
          <p className="max-w-sm text-xs text-ink-muted">
            Clique em <strong>+ Novo</strong> na barra superior para criar seu primeiro board.
          </p>
        </div>
      )}

      {hint && (
        <div className="pointer-events-none fixed top-[66px] left-1/2 z-30 -translate-x-1/2 rounded-full border border-border bg-surface/95 px-3.5 py-1.5 text-xs font-semibold text-ink shadow-card backdrop-blur">
          {hint}
        </div>
      )}

      {toast && (
        <div className="pointer-events-none fixed right-5 bottom-20 z-40 rounded-xl border border-accent/40 bg-surface px-4 py-2.5 text-xs font-semibold text-ink shadow-float">
          {toast}
        </div>
      )}
    </main>
  );
}
