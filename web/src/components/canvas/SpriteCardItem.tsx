import { useEffect, useRef } from 'react';
import { resolveRepoUrl } from '../../api/client';
import { useFrameboardStore } from '../../store/useFrameboardStore';
import type { CardBg, SpriteCard } from '../../types/board';
import { BoardCard } from './BoardCard';

const DIRS = ['S', 'N', 'W', 'E'];
const SPEEDS = [1, 0.5, 0.25];

export function SpriteCardItem({ card }: { card: SpriteCard }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const frameRef = useRef(0);

  const globalPlaying = useFrameboardStore((s) => s.globalPlaying);
  const groundTile = useFrameboardStore((s) => s.board?.groundTile);
  const updateCard = useFrameboardStore((s) => s.updateCard);
  const deleteCard = useFrameboardStore((s) => s.deleteCard);
  const openInspector = useFrameboardStore((s) => s.openInspector);

  const cellW = card.cellW || 64;
  const cellH = card.cellH || 64;
  const rows = card.rows || 4;
  const row = card.row || 0;
  const speed = card.speed || 1;
  const fps = card.fps || 8;
  const rendering = card.rendering || 'pixel';

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      imgRef.current = img;
      const detectedFrames = card.frames || Math.max(1, Math.floor(img.naturalWidth / cellW));
      const detectedRows = card.rows || Math.max(1, Math.floor(img.naturalHeight / cellH));
      if (!card.frames || !card.rows) {
        updateCard(card.id, { frames: detectedFrames, rows: detectedRows });
      }
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.clearRect(0, 0, cellW, cellH);
        ctx.imageSmoothingEnabled = rendering !== 'pixel';
        ctx.drawImage(
          img,
          (frameRef.current % Math.max(1, detectedFrames)) * cellW,
          (row % Math.max(1, detectedRows)) * cellH,
          cellW,
          cellH,
          0,
          0,
          cellW,
          cellH
        );
      }
    };
    img.src = resolveRepoUrl(card.src);
    return () => {
      cancelled = true;
    };
  }, [card.id, card.src, card.frames, card.rows, cellW, cellH, row, rendering, updateCard]);

  useEffect(() => {
    let rafId = 0;
    let lastTick = performance.now();

    const draw = () => {
      const img = imgRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!img || !canvas || !ctx) return;
      const totalFrames = Math.max(1, card.frames || Math.floor(img.naturalWidth / cellW));
      const totalRows = Math.max(1, card.rows || Math.floor(img.naturalHeight / cellH));
      ctx.clearRect(0, 0, cellW, cellH);
      ctx.imageSmoothingEnabled = rendering !== 'pixel';
      ctx.drawImage(
        img,
        (frameRef.current % totalFrames) * cellW,
        (row % totalRows) * cellH,
        cellW,
        cellH,
        0,
        0,
        cellW,
        cellH
      );
    };

    const tick = (now: number) => {
      if (globalPlaying) {
        const interval = 1000 / Math.max(1, fps * speed);
        if (now - lastTick >= interval) {
          lastTick = now;
          const totalFrames = Math.max(1, card.frames || 1);
          frameRef.current = (frameRef.current + 1) % totalFrames;
          draw();
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    draw();
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [globalPlaying, fps, speed, card.frames, card.rows, cellW, cellH, row, rendering]);

  const bgOrder: CardBg[] = groundTile
    ? ['ground', 'dark', 'checker']
    : ['checker', 'dark', 'light'];

  const cycleBg = () => {
    const current = card.bg || (groundTile ? 'ground' : 'checker');
    const next = bgOrder[(bgOrder.indexOf(current) + 1) % bgOrder.length];
    updateCard(card.id, { bg: next });
  };

  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    updateCard(card.id, { speed: next });
  };

  return (
    <BoardCard card={card}>
      <BoardCard.Header className="bg-surface-subtle">
        <BoardCard.Title>
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              globalPlaying ? 'bg-emerald-500' : 'bg-ink-muted/40'
            }`}
          />
          <span className="truncate" title={card.title}>
            {card.title || card.src}
          </span>
        </BoardCard.Title>
        <BoardCard.Actions>
          <BoardCard.IconButton
            title="Abrir Animation Inspector"
            onClick={() => openInspector(card.id)}
          >
            🔍
          </BoardCard.IconButton>
          <BoardCard.IconButton
            title="Remover card"
            danger
            onClick={() => deleteCard(card.id)}
          >
            ×
          </BoardCard.IconButton>
        </BoardCard.Actions>
      </BoardCard.Header>

      <BoardCard.Media
        bg={card.bg || (groundTile ? 'ground' : 'checker')}
        groundTile={groundTile}
        onDoubleClick={() => openInspector(card.id)}
      >
        <canvas
          ref={canvasRef}
          width={cellW}
          height={cellH}
          className={`h-full w-full object-contain ${
            rendering === 'pixel' ? 'fb-pixelated' : ''
          }`}
        />
      </BoardCard.Media>

      <BoardCard.Controls>
        <div className="flex items-center gap-1">
          {rows >= 4 ? (
            DIRS.map((label, idx) => (
              <button
                key={label}
                type="button"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  updateCard(card.id, { row: idx });
                }}
                className={`cursor-pointer rounded px-1.5 py-0.5 text-[10px] font-bold transition ${
                  row === idx
                    ? 'bg-accent text-white'
                    : 'bg-surface text-ink-muted hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))
          ) : (
            <span className="text-[10px] text-ink-muted">
              {card.frames || '?'}f · {cellW}px
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Velocidade"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              cycleSpeed();
            }}
            className="cursor-pointer rounded bg-surface px-1.5 py-0.5 text-[10px] font-bold text-ink-muted hover:text-ink"
          >
            {speed}x
          </button>
          <button
            type="button"
            title="Alternar fundo"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              cycleBg();
            }}
            className="cursor-pointer rounded bg-surface px-1.5 py-0.5 text-[10px] font-bold text-ink-muted hover:text-ink"
          >
            ◐
          </button>
        </div>
      </BoardCard.Controls>

      {card.caption && <BoardCard.Caption>{card.caption}</BoardCard.Caption>}
      <BoardCard.ResizeHandle />
    </BoardCard>
  );
}
