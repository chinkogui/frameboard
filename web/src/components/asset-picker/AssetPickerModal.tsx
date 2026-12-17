import { useEffect, useMemo, useState } from 'react';
import { resolveRepoUrl } from '../../api/client';
import { uid, useFrameboardStore } from '../../store/useFrameboardStore';
import type { BoardCardData, ProjectAsset } from '../../types/board';
import { Modal } from '../ui/Modal';

interface AssetPickerModalProps {
  getViewportSize: () => { width: number; height: number };
}

export function AssetPickerModal({ getViewportSize }: AssetPickerModalProps) {
  const open = useFrameboardStore((s) => s.assetPickerOpen);
  const closeAssetPicker = useFrameboardStore((s) => s.closeAssetPicker);
  const assets = useFrameboardStore((s) => s.assets);
  const config = useFrameboardStore((s) => s.config);
  const board = useFrameboardStore((s) => s.board);
  const addCard = useFrameboardStore((s) => s.addCard);
  const showToast = useFrameboardStore((s) => s.showToast);

  const [query, setQuery] = useState('');
  const [autoSprite, setAutoSprite] = useState(config.autoDetectSpritesheet);

  useEffect(() => {
    setAutoSprite(config.autoDetectSpritesheet);
  }, [config.autoDetectSpritesheet]);

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (assets || []).filter((a) => !q || a.path.toLowerCase().includes(q)).slice(0, 150);
  }, [assets, query]);

  const insertAsset = (asset: ProjectAsset) => {
    if (!board) return;
    const { width, height } = getViewportSize();
    const vp = board.viewport;
    const cx = (width / 2 - vp.x) / vp.zoom;
    const cy = (height / 2 - vp.y) / vp.zoom;
    const w = asset.size?.width || 240;
    const h = asset.size?.height || 200;

    let isSprite = false;
    let cellW = 64;
    let cellH = 64;
    let frames = 1;
    let rows = 1;

    if (autoSprite && asset.path.toLowerCase().endsWith('.png')) {
      if (h === 512 && w % 128 === 0) {
        isSprite = true;
        cellW = 128;
        cellH = 128;
        rows = 4;
        frames = w / 128;
      } else if (h === 256 && w % 64 === 0) {
        isSprite = true;
        cellW = 64;
        cellH = 64;
        rows = 4;
        frames = w / 64;
      } else if (h === 128 && w > 128 && w % 128 === 0) {
        isSprite = true;
        cellW = 128;
        cellH = 128;
        rows = 1;
        frames = w / 128;
      } else if (h === 64 && w > 64 && w % 64 === 0) {
        isSprite = true;
        cellW = 64;
        cellH = 64;
        rows = 1;
        frames = w / 64;
      }
    }

    const card: BoardCardData = isSprite
      ? {
          id: uid('spr'),
          type: 'sprite',
          title: asset.name.replace(/\.png$/i, ''),
          src: asset.path,
          cellW,
          cellH,
          frames,
          rows,
          row: 0,
          fps: 8,
          bg: board.groundTile ? 'ground' : 'checker',
          rendering: 'pixel',
          x: Math.round(cx - 105),
          y: Math.round(cy - 115),
          w: 210,
          h: 230,
        }
      : {
          id: uid('img'),
          type: 'image',
          title: asset.name.replace(/\.(png|gif|webp|jpg|jpeg|svg)$/i, ''),
          src: asset.path,
          bg: 'dark',
          rendering: board.rendering || config.defaultRendering,
          x: Math.round(cx - 140),
          y: Math.round(cy - 120),
          w: Math.min(440, Math.max(200, w)),
          h: Math.min(360, Math.max(180, h + 40)),
        };

    addCard(card);
    closeAssetPicker();
    showToast(`Asset '${asset.name}' adicionado`);
  };

  return (
    <Modal open={open} onClose={closeAssetPicker} className="w-full max-w-4xl">
      <Modal.Header
        title="Adicionar Asset do Projeto"
        subtitle={`Pastas monitoradas: ${config.assetsDirs.join(', ')}`}
      />

      <div className="flex flex-wrap items-center gap-3 border-b border-border bg-surface px-5 py-3">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filtrar por nome ou pasta..."
          autoFocus
          className="h-9 min-w-[240px] flex-1 rounded-lg border border-border bg-surface-subtle px-3 text-xs text-ink outline-none focus:border-accent"
        />
        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-muted">
          <input
            type="checkbox"
            checked={autoSprite}
            onChange={(e) => setAutoSprite(e.target.checked)}
            className="accent-accent"
          />
          Auto-detectar spritesheet animado (64px / 128px)
        </label>
      </div>

      <Modal.Body className="p-4">
        {assets === null ? (
          <div className="py-12 text-center text-xs text-ink-muted">Carregando assets...</div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-xs text-ink-muted">
            Nenhum asset encontrado para esse filtro.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {filtered.map((a) => (
              <button
                key={a.path}
                type="button"
                onClick={() => insertAsset(a)}
                className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-border bg-surface-subtle text-left transition hover:border-accent hover:shadow-card"
              >
                <div className="flex h-28 w-full items-center justify-center bg-[#18171e] p-2">
                  <img
                    src={resolveRepoUrl(a.path)}
                    alt={a.name}
                    loading="lazy"
                    className={`max-h-full max-w-full object-contain ${
                      config.defaultRendering === 'pixel' ? 'fb-pixelated' : ''
                    }`}
                  />
                </div>
                <div className="px-2.5 py-2">
                  <div className="truncate text-xs font-bold text-ink" title={a.name}>
                    {a.name}
                  </div>
                  <div className="truncate text-[10px] text-ink-muted" title={a.path}>
                    {a.size ? `${a.size.width}x${a.size.height} · ` : ''}
                    {a.path}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </Modal.Body>
    </Modal>
  );
}
