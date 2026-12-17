import { resolveRepoUrl } from '../../api/client';
import { useFrameboardStore } from '../../store/useFrameboardStore';
import type { CardBg, ImageCard } from '../../types/board';
import { BoardCard } from './BoardCard';

export function ImageCardItem({ card }: { card: ImageCard }) {
  const groundTile = useFrameboardStore((s) => s.board?.groundTile);
  const boardRendering = useFrameboardStore((s) => s.board?.rendering);
  const defaultRendering = useFrameboardStore((s) => s.config.defaultRendering);
  const updateCard = useFrameboardStore((s) => s.updateCard);
  const deleteCard = useFrameboardStore((s) => s.deleteCard);

  const rendering = card.rendering || boardRendering || defaultRendering;
  const bgOrder: CardBg[] = groundTile
    ? ['dark', 'ground', 'checker', 'light']
    : ['dark', 'checker', 'light'];

  const cycleBg = () => {
    const current = card.bg || 'dark';
    const next = bgOrder[(bgOrder.indexOf(current) + 1) % bgOrder.length];
    updateCard(card.id, { bg: next });
  };

  const toggleRendering = () => {
    updateCard(card.id, { rendering: rendering === 'pixel' ? 'smooth' : 'pixel' });
  };

  return (
    <BoardCard card={card}>
      <BoardCard.Header className="bg-surface-subtle">
        <BoardCard.Title>
          <span className="truncate" title={card.title}>
            {card.title || card.src}
          </span>
        </BoardCard.Title>
        <BoardCard.Actions>
          <BoardCard.IconButton
            title={`Renderização: ${rendering === 'pixel' ? 'Pixel Art (nearest)' : 'Suave (3D/UI)'} — clique para alternar`}
            onClick={toggleRendering}
          >
            <span className="text-[10px] font-bold uppercase">
              {rendering === 'pixel' ? 'PX' : 'SM'}
            </span>
          </BoardCard.IconButton>
          <BoardCard.IconButton title="Alternar fundo" onClick={cycleBg}>
            ◐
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

      <BoardCard.Media bg={card.bg || 'dark'} groundTile={groundTile}>
        <img
          src={resolveRepoUrl(card.src)}
          alt={card.title || ''}
          draggable={false}
          className={`max-h-full max-w-full object-contain ${
            rendering === 'pixel' ? 'fb-pixelated' : ''
          }`}
        />
      </BoardCard.Media>

      {card.caption && <BoardCard.Caption>{card.caption}</BoardCard.Caption>}
      <BoardCard.ResizeHandle />
    </BoardCard>
  );
}
