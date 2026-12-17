import type { SectionCard } from '../../types/board';
import { BoardCard } from './BoardCard';

export function SectionCardItem({ card }: { card: SectionCard }) {
  return (
    <BoardCard card={card} variant="section" className="rounded-2xl">
      <BoardCard.Header
        moveChildren
        className="border-b-0 bg-transparent px-4 py-3"
      >
        <div>
          <div className="text-sm font-extrabold tracking-tight text-ink">
            {card.title || 'Seção'}
          </div>
          {card.subtitle && (
            <div className="text-xs text-ink-muted">{card.subtitle}</div>
          )}
        </div>
      </BoardCard.Header>
      <BoardCard.ResizeHandle />
    </BoardCard>
  );
}
