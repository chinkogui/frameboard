import { useFrameboardStore } from '../../store/useFrameboardStore';
import type { NoteCard } from '../../types/board';
import { BoardCard } from './BoardCard';

export function NoteCardItem({ card }: { card: NoteCard }) {
  const author = useFrameboardStore((s) => s.config.author);
  const updateCard = useFrameboardStore((s) => s.updateCard);
  const deleteCard = useFrameboardStore((s) => s.deleteCard);

  const role = card.role || 'human';
  const roleLabel =
    role === 'human'
      ? author
      : role === 'todo'
        ? 'Polimento'
        : role === 'decision'
          ? 'Aprovado'
          : 'Agente';

  return (
    <BoardCard card={card} variant={`note-${role}`}>
      <BoardCard.Header className="border-b border-current/15">
        <BoardCard.Title>
          <span className="shrink-0 rounded-full bg-current/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            {roleLabel}
          </span>
          <input
            type="text"
            value={card.title || ''}
            placeholder="Título..."
            onMouseDown={(e) => e.stopPropagation()}
            onChange={(e) => updateCard(card.id, { title: e.target.value })}
            className="min-w-0 flex-1 bg-transparent text-xs font-bold outline-none placeholder:opacity-50"
          />
        </BoardCard.Title>
        <BoardCard.Actions>
          <BoardCard.IconButton
            title="Remover card"
            danger
            onClick={() => deleteCard(card.id)}
          >
            ×
          </BoardCard.IconButton>
        </BoardCard.Actions>
      </BoardCard.Header>

      <textarea
        value={card.text || ''}
        placeholder="Escreva sua ideia, crítica ou pergunta..."
        onMouseDown={(e) => e.stopPropagation()}
        onChange={(e) => updateCard(card.id, { text: e.target.value })}
        className="min-h-0 flex-1 resize-none bg-transparent p-2.5 text-xs leading-relaxed outline-none placeholder:opacity-50 select-text"
      />
      <BoardCard.ResizeHandle />
    </BoardCard>
  );
}
