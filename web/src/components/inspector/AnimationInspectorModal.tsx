import { useEffect, useRef, useState } from 'react';
import { resolveRepoUrl } from '../../api/client';
import { uid, useFrameboardStore } from '../../store/useFrameboardStore';
import type { NoteCard, SpriteCard } from '../../types/board';
import { Modal } from '../ui/Modal';

const DIR_NAMES = ['South', 'North', 'West', 'East'];
const SPEEDS = [
  { value: 1, label: '1x' },
  { value: 0.5, label: '1/2x' },
  { value: 0.25, label: '1/4x' },
  { value: 0.125, label: '1/8x' },
];
const ZOOMS = [2, 3, 4, 6];

type InspectorBg = 'ground' | 'dark' | 'checker' | 'light';

export function AnimationInspectorModal() {
  const inspectorCardId = useFrameboardStore((s) => s.inspectorCardId);
  const closeInspector = useFrameboardStore((s) => s.closeInspector);
  const board = useFrameboardStore((s) => s.board);
  const addCard = useFrameboardStore((s) => s.addCard);
  const addArrow = useFrameboardStore((s) => s.addArrow);

  const card = board?.cards.find(
    (c): c is SpriteCard => c.id === inspectorCardId && c.type === 'sprite'
  );
  const groundTile = board?.groundTile;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const groundImgRef = useRef<HTMLImageElement | null>(null);

  const [playing, setPlaying] = useState(true);
  const [frame, setFrame] = useState(0);
  const [row, setRow] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [zoom, setZoom] = useState(3);
  const [bg, setBg] = useState<InspectorBg>(groundTile ? 'ground' : 'checker');

  useEffect(() => {
    if (!card) return;
    setFrame(0);
    setRow(card.row || 0);
    setPlaying(true);
    setBg(groundTile ? 'ground' : 'checker');

    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
    };
    img.src = resolveRepoUrl(card.src);
  }, [card?.id, card?.src, groundTile]);

  useEffect(() => {
    if (!groundTile) {
      groundImgRef.current = null;
      return;
    }
    const g = new Image();
    g.onload = () => {
      groundImgRef.current = g;
    };
    g.src = resolveRepoUrl(groundTile);
  }, [groundTile]);

  useEffect(() => {
    if (!card || !playing) return;
    const fps = card.fps || 8;
    const totalFrames = Math.max(1, card.frames || 1);
    const interval = 1000 / Math.max(0.5, fps * speed);
    const id = window.setInterval(() => {
      setFrame((f) => (f + 1) % totalFrames);
    }, interval);
    return () => window.clearInterval(id);
  }, [card, playing, speed]);

  useEffect(() => {
    if (!card) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const img = imgRef.current;
    if (!canvas || !ctx) return;

    const cw = card.cellW || 64;
    const ch = card.cellH || 64;
    canvas.width = cw * zoom;
    canvas.height = ch * zoom;
    ctx.imageSmoothingEnabled = (card.rendering || 'pixel') !== 'pixel';

    if (bg === 'ground' && groundImgRef.current) {
      const tileSize = 64 * zoom;
      for (let y = 0; y < canvas.height; y += tileSize) {
        for (let x = 0; x < canvas.width; x += tileSize) {
          ctx.drawImage(groundImgRef.current, 0, 0, 64, 64, x, y, tileSize, tileSize);
        }
      }
    } else if (bg === 'checker') {
      const s = 16;
      for (let y = 0; y < canvas.height; y += s) {
        for (let x = 0; x < canvas.width; x += s) {
          ctx.fillStyle = (x / s + y / s) % 2 === 0 ? '#2b2a33' : '#3a3946';
          ctx.fillRect(x, y, s, s);
        }
      }
    } else if (bg === 'light') {
      ctx.fillStyle = '#f4f2ec';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else {
      ctx.fillStyle = '#18171e';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    if (img) {
      const totalFrames = Math.max(1, card.frames || 1);
      const totalRows = Math.max(1, card.rows || 1);
      ctx.drawImage(
        img,
        (frame % totalFrames) * cw,
        (row % totalRows) * ch,
        cw,
        ch,
        0,
        0,
        cw * zoom,
        ch * zoom
      );
    }
  }, [card, frame, row, zoom, bg]);

  const totalFrames = Math.max(1, card?.frames || 1);
  const totalRows = Math.max(1, card?.rows || 1);

  const handleCommentFrame = () => {
    if (!card) return;
    const dirLabel = totalRows >= 4 ? ` · ${DIR_NAMES[row]}` : '';
    const tag = `[${card.title || card.id} · F${frame + 1}/${totalFrames}${dirLabel}]`;
    closeInspector();
    const note: NoteCard = {
      id: uid('note'),
      type: 'note',
      role: 'human',
      title: tag,
      text: '',
      x: card.x + card.w + 24,
      y: card.y,
      w: 250,
      h: 140,
    };
    addCard(note);
    addArrow({ id: uid('arr'), from: note.id, to: card.id, dashed: true });
  };

  return (
    <Modal open={Boolean(card)} onClose={closeInspector} className="w-full max-w-2xl">
      {card && (
        <>
          <Modal.Header
            title={card.title || card.id}
            subtitle={`${card.src} · ${card.cellW || 64}x${card.cellH || 64}px · ${totalFrames} frames`}
          />

          <Modal.Body className="flex flex-col items-center gap-4 p-5">
            <div className="flex max-h-[420px] w-full items-center justify-center overflow-auto rounded-xl border border-border bg-[#151419] p-4">
              <canvas ref={canvasRef} className="fb-pixelated rounded" />
            </div>

            <div className="flex w-full flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="h-8 cursor-pointer rounded-lg bg-accent px-3 text-xs font-semibold text-white hover:bg-accent-hover"
                >
                  {playing ? '⏸ Pausar' : '▶ Tocar'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setFrame((f) => (f - 1 + totalFrames) % totalFrames);
                  }}
                  className="h-8 cursor-pointer rounded-lg border border-border bg-surface-subtle px-2.5 text-xs font-semibold text-ink hover:border-accent"
                >
                  ◀ Frame
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setFrame((f) => (f + 1) % totalFrames);
                  }}
                  className="h-8 cursor-pointer rounded-lg border border-border bg-surface-subtle px-2.5 text-xs font-semibold text-ink hover:border-accent"
                >
                  Frame ▶
                </button>
                <span className="rounded-md bg-surface-subtle px-2.5 py-1 text-xs font-bold text-ink-muted">
                  F {frame + 1} / {totalFrames}
                </span>

                {totalRows >= 4 && (
                  <div className="ml-auto flex items-center gap-1">
                    {DIR_NAMES.map((name, idx) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setRow(idx)}
                        className={`h-7 cursor-pointer rounded-md px-2 text-xs font-semibold transition ${
                          row === idx
                            ? 'bg-accent text-white'
                            : 'border border-border bg-surface-subtle text-ink-muted hover:text-ink'
                        }`}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <input
                type="range"
                min={0}
                max={Math.max(0, totalFrames - 1)}
                value={frame}
                onChange={(e) => {
                  setPlaying(false);
                  setFrame(Number(e.target.value));
                }}
                className="w-full accent-accent"
              />
            </div>
          </Modal.Body>

          <Modal.Footer>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center gap-1">
                <span className="text-ink-muted">Vel:</span>
                {SPEEDS.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => setSpeed(s.value)}
                    className={`cursor-pointer rounded px-2 py-1 font-semibold ${
                      speed === s.value
                        ? 'bg-accent text-white'
                        : 'bg-surface text-ink-muted hover:text-ink'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1">
                <span className="text-ink-muted">Zoom:</span>
                {ZOOMS.map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZoom(z)}
                    className={`cursor-pointer rounded px-2 py-1 font-semibold ${
                      zoom === z
                        ? 'bg-accent text-white'
                        : 'bg-surface text-ink-muted hover:text-ink'
                    }`}
                  >
                    {z}x
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1">
                <span className="text-ink-muted">Fundo:</span>
                {groundTile && (
                  <button
                    type="button"
                    onClick={() => setBg('ground')}
                    className={`cursor-pointer rounded px-2 py-1 font-semibold ${
                      bg === 'ground'
                        ? 'bg-accent text-white'
                        : 'bg-surface text-ink-muted hover:text-ink'
                    }`}
                  >
                    Chão
                  </button>
                )}
                {(['dark', 'checker', 'light'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setBg(mode)}
                    className={`cursor-pointer rounded px-2 py-1 font-semibold ${
                      bg === mode
                        ? 'bg-accent text-white'
                        : 'bg-surface text-ink-muted hover:text-ink'
                    }`}
                  >
                    {mode === 'dark' ? 'Escuro' : mode === 'checker' ? 'Xadrez' : 'Claro'}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleCommentFrame}
              className="h-8 cursor-pointer rounded-lg border border-note-human-border bg-note-human-bg px-3 text-xs font-bold text-note-human-ink hover:opacity-90"
            >
              + Comentar neste frame
            </button>
          </Modal.Footer>
        </>
      )}
    </Modal>
  );
}
