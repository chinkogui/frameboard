import { useFrameboardStore } from '../../store/useFrameboardStore';
import type { BoardThread } from '../../types/board';

const EMPTY_THREADS: BoardThread[] = [];

export function ThreadsLayer() {
  const threads = useFrameboardStore((s) => s.board?.threads ?? EMPTY_THREADS);
  const activeThreadId = useFrameboardStore((s) => s.activeThreadId);
  const draftThreadAnchor = useFrameboardStore((s) => s.draftThreadAnchor);
  const openThreadDrawer = useFrameboardStore((s) => s.openThreadDrawer);

  const visiblePointThreads = threads.filter(
    (t) =>
      t.anchor.type === 'point' &&
      (t.status === 'open' || t.id === activeThreadId)
  );

  return (
    <div className="pointer-events-none absolute top-0 left-0 z-20">
      {visiblePointThreads.map((thread, idx) => {
        if (thread.anchor.type !== 'point') return null;
        const isActive = thread.id === activeThreadId;
        const isResolved = thread.status === 'resolved';
        const lastMsg = thread.messages[thread.messages.length - 1];
        const fromAgent = lastMsg?.role === 'agent';

        return (
          <button
            key={thread.id}
            type="button"
            title={
              thread.title ||
              `${lastMsg?.author || 'Thread'}: ${(lastMsg?.text || '').slice(0, 60)}`
            }
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              openThreadDrawer(thread.id);
            }}
            style={{
              left: thread.anchor.x,
              top: thread.anchor.y,
            }}
            className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-full flex h-8 min-w-8 cursor-pointer items-center justify-center gap-1 rounded-full rounded-bl-sm border-2 px-2 text-[11px] font-bold shadow-float transition-transform hover:scale-110 ${
              isResolved
                ? 'border-border bg-surface text-ink-muted opacity-80'
                : fromAgent
                  ? 'border-white bg-indigo-600 text-white'
                  : 'border-white bg-accent text-white'
            } ${isActive ? 'scale-115 ring-4 ring-accent/35' : ''}`}
          >
            <span>{idx + 1}</span>
            {thread.messages.length > 1 && (
              <span className="rounded-full bg-black/20 px-1 text-[9px]">
                {thread.messages.length}
              </span>
            )}
          </button>
        );
      })}

      {draftThreadAnchor?.type === 'point' && (
        <div
          style={{
            left: draftThreadAnchor.x,
            top: draftThreadAnchor.y,
          }}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full flex h-8 w-8 animate-pulse items-center justify-center rounded-full rounded-bl-sm border-2 border-white bg-accent text-xs font-bold text-white shadow-float ring-4 ring-accent/30"
        >
          +
        </div>
      )}
    </div>
  );
}
