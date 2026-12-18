import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { useFrameboardStore } from '../../store/useFrameboardStore';
import type { BoardCardData, BoardThread, ThreadAnchor } from '../../types/board';

const EMPTY_CARDS: BoardCardData[] = [];
const EMPTY_THREADS: BoardThread[] = [];

interface ThreadDrawerContextValue {
  onFocusAnchor: (anchor: ThreadAnchor) => void;
}

const ThreadDrawerContext = createContext<ThreadDrawerContextValue | null>(null);

function useThreadDrawerContext() {
  const ctx = useContext(ThreadDrawerContext);
  if (!ctx) throw new Error('ThreadDrawer subcomponents must be used inside <ThreadDrawer>');
  return ctx;
}

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function useAnchorLabel(anchor: ThreadAnchor): string {
  const cards = useFrameboardStore((s) => s.board?.cards ?? EMPTY_CARDS);
  if (anchor.type === 'card') {
    const card = cards.find((c) => c.id === anchor.cardId);
    return card ? `Card: ${card.title || card.id}` : `Card: ${anchor.cardId}`;
  }
  return `Pin (${anchor.x}, ${anchor.y})`;
}

function ThreadDrawerRoot({
  onFocusAnchor,
  children,
}: {
  onFocusAnchor: (anchor: ThreadAnchor) => void;
  children: ReactNode;
}) {
  const open = useFrameboardStore((s) => s.threadDrawerOpen);
  if (!open) return null;

  return (
    <ThreadDrawerContext.Provider value={{ onFocusAnchor }}>
      <aside
        onMouseDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className="fixed top-[52px] right-0 bottom-0 z-30 flex w-[370px] max-w-[92vw] flex-col border-l border-border bg-surface text-ink shadow-float"
      >
        {children}
      </aside>
    </ThreadDrawerContext.Provider>
  );
}

function ThreadDrawerHeader({
  title,
  onBack,
  actions,
}: {
  title: string;
  onBack?: () => void;
  actions?: ReactNode;
}) {
  const closeThreadDrawer = useFrameboardStore((s) => s.closeThreadDrawer);
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-3.5 py-2.5">
      <div className="flex min-w-0 items-center gap-2">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            title="Voltar para lista"
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface-subtle text-xs font-bold text-ink-muted hover:text-ink"
          >
            ←
          </button>
        )}
        <h2 className="truncate text-xs font-bold uppercase tracking-wide text-ink">{title}</h2>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {actions}
        <button
          type="button"
          onClick={closeThreadDrawer}
          title="Fechar painel (Esc)"
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-sm text-ink-muted hover:bg-surface-subtle hover:text-ink"
        >
          ×
        </button>
      </div>
    </div>
  );
}

function ThreadDrawerDraftComposer({ anchor }: { anchor: ThreadAnchor }) {
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const createThread = useFrameboardStore((s) => s.createThread);
  const cancelDraftThread = useFrameboardStore((s) => s.cancelDraftThread);
  const session = useFrameboardStore((s) => s.session);
  const anchorLabel = useAnchorLabel(anchor);

  useEffect(() => {
    inputRef.current?.focus();
  }, [anchor]);

  const handleSubmit = async () => {
    if (!text.trim() || submitting) return;
    setSubmitting(true);
    await createThread(anchor, text, title);
    setSubmitting(false);
    setTitle('');
    setText('');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-3 p-3.5">
      <div className="rounded-lg border border-border bg-surface-subtle px-3 py-2 text-[11px] text-ink-muted">
        Ancorado em <strong className="text-ink">{anchorLabel}</strong>
      </div>

      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Título opcional (ex: Ajustar frame de impacto)"
        className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-ink outline-none focus:border-accent"
      />

      <textarea
        ref={inputRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        rows={4}
        placeholder="Escreva sua mensagem para iniciar a thread... (Enter envia, Shift+Enter quebra linha)"
        className="w-full resize-none rounded-lg border border-border bg-canvas p-3 text-xs leading-relaxed text-ink outline-none focus:border-accent"
      />

      {session && session.state !== 'waiting' && (
        <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              session.state === 'connected' ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          <span>
            {session.state === 'connected'
              ? `Será enviado ao vivo para sessão ${session.code}`
              : `Sessão ${session.code} ocupada — entrará na fila`}
          </span>
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={cancelDraftThread}
          className="cursor-pointer rounded-lg border border-border bg-surface-subtle px-3 py-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={!text.trim() || submitting}
          onClick={() => void handleSubmit()}
          className="cursor-pointer rounded-lg bg-accent px-3.5 py-1.5 text-xs font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {submitting ? 'Enviando...' : 'Abrir Thread'}
        </button>
      </div>
    </div>
  );
}

function ThreadDrawerDetail({ thread }: { thread: BoardThread }) {
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const { onFocusAnchor } = useThreadDrawerContext();
  const replyToThread = useFrameboardStore((s) => s.replyToThread);
  const setThreadStatus = useFrameboardStore((s) => s.setThreadStatus);
  const deleteThread = useFrameboardStore((s) => s.deleteThread);
  const session = useFrameboardStore((s) => s.session);
  const anchorLabel = useAnchorLabel(thread.anchor);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thread.messages.length]);

  const handleSend = async () => {
    if (!reply.trim() || sending) return;
    setSending(true);
    const updated = await replyToThread(thread.id, reply);
    setSending(false);
    if (updated) setReply('');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border/70 bg-surface-subtle px-3.5 py-2">
        <button
          type="button"
          onClick={() => onFocusAnchor(thread.anchor)}
          title="Centralizar câmera na âncora"
          className="min-w-0 truncate cursor-pointer text-left text-[11px] font-semibold text-accent hover:underline"
        >
          📍 {anchorLabel}
        </button>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              void setThreadStatus(thread.id, thread.status === 'open' ? 'resolved' : 'open')
            }
            className="cursor-pointer rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink hover:border-accent"
          >
            {thread.status === 'open' ? '✓ Resolver' : '↺ Reabrir'}
          </button>
          <button
            type="button"
            title="Excluir thread"
            onClick={() => void deleteThread(thread.id)}
            className="cursor-pointer rounded-md border border-border bg-surface px-1.5 py-0.5 text-[11px] text-ink-muted hover:border-rose-500/40 hover:text-rose-500"
          >
            🗑
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
        {thread.messages.map((m) => {
          const isAgent = m.role === 'agent';
          return (
            <div
              key={m.id}
              className={`rounded-xl border px-3 py-2 text-xs leading-relaxed ${
                isAgent
                  ? 'border-indigo-500/30 bg-indigo-500/10 text-ink'
                  : 'border-border bg-canvas text-ink'
              }`}
            >
              <div className="mb-1 flex items-center justify-between gap-2 text-[10px]">
                <span className="font-bold uppercase tracking-wider text-ink-muted">
                  {isAgent ? '🤖 ' : ''}
                  {m.author}
                </span>
                <span className="text-ink-muted/75">{formatTime(m.createdAt)}</span>
              </div>
              <p className="whitespace-pre-wrap break-words select-text">{m.text}</p>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <div className="shrink-0 border-t border-border bg-surface p-3">
        {session && session.state !== 'waiting' && (
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] text-ink-muted">
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full ${
                session.state === 'connected' ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <span>
              {session.state === 'connected'
                ? `Sessão ${session.code} ouvindo`
                : `Sessão ${session.code} ocupada (enfileira)`}
            </span>
          </div>
        )}
        <div className="flex gap-2">
          <textarea
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={2}
            placeholder="Responder na thread... (Enter envia)"
            className="min-w-0 flex-1 resize-none rounded-lg border border-border bg-canvas px-2.5 py-2 text-xs text-ink outline-none focus:border-accent"
          />
          <button
            type="button"
            disabled={!reply.trim() || sending}
            onClick={() => void handleSend()}
            className="shrink-0 self-end cursor-pointer rounded-lg bg-accent px-3 py-2 text-xs font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Enviar
          </button>
        </div>
      </div>
    </div>
  );
}

function ThreadDrawerListItem({ thread }: { thread: BoardThread }) {
  const { onFocusAnchor } = useThreadDrawerContext();
  const openThreadDrawer = useFrameboardStore((s) => s.openThreadDrawer);
  const anchorLabel = useAnchorLabel(thread.anchor);
  const first = thread.messages[0];
  const last = thread.messages[thread.messages.length - 1];
  const fromAgent = last?.role === 'agent';

  return (
    <button
      type="button"
      onClick={() => {
        openThreadDrawer(thread.id);
        onFocusAnchor(thread.anchor);
      }}
      className="w-full cursor-pointer rounded-xl border border-border bg-canvas p-3 text-left transition hover:border-accent"
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="truncate text-xs font-bold text-ink">
          {thread.title || (first?.text || 'Thread').slice(0, 42)}
        </span>
        <span className="shrink-0 rounded-full bg-surface-subtle px-1.5 py-0.5 text-[10px] font-bold text-ink-muted">
          💬 {thread.messages.length}
        </span>
      </div>
      {last && (
        <p className="mb-1.5 line-clamp-2 text-[11px] leading-snug text-ink-muted">
          <strong className="text-ink">{last.author}:</strong> {last.text}
        </p>
      )}
      <div className="flex items-center justify-between gap-2 text-[10px] text-ink-muted">
        <span className="truncate">📍 {anchorLabel}</span>
        {thread.status === 'open' && (
          <span
            className={`shrink-0 font-semibold ${
              fromAgent ? 'text-indigo-500 dark:text-indigo-400' : 'text-accent'
            }`}
          >
            {fromAgent ? '● Agente respondeu' : '○ Aguardando agente'}
          </span>
        )}
      </div>
    </button>
  );
}

function ThreadDrawerList() {
  const [filter, setFilter] = useState<'open' | 'resolved'>('open');
  const threads = useFrameboardStore((s) => s.board?.threads ?? EMPTY_THREADS);
  const setTool = useFrameboardStore((s) => s.setTool);

  const openThreads = threads.filter((t) => t.status === 'open');
  const resolvedThreads = threads.filter((t) => t.status === 'resolved');
  const visible = (filter === 'open' ? openThreads : resolvedThreads)
    .slice()
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border/70 px-3.5 py-2">
        <div className="flex items-center gap-1 rounded-lg bg-surface-subtle p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setFilter('open')}
            className={`cursor-pointer rounded-md px-2.5 py-1 transition ${
              filter === 'open' ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
            }`}
          >
            Abertas ({openThreads.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('resolved')}
            className={`cursor-pointer rounded-md px-2.5 py-1 transition ${
              filter === 'resolved'
                ? 'bg-surface text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Resolvidas ({resolvedThreads.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setTool('comment')}
          title="Clique em qualquer ponto do canvas (C)"
          className="cursor-pointer rounded-lg bg-accent px-2.5 py-1 text-[11px] font-bold text-white hover:opacity-90"
        >
          + Pin
        </button>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3.5">
        {visible.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-xs text-ink-muted">
            <p className="font-semibold text-ink">
              {filter === 'open' ? 'Nenhuma thread aberta' : 'Nenhuma thread resolvida'}
            </p>
            <p className="max-w-[240px] text-[11px]">
              Use a ferramenta <strong>Comentário (C)</strong> para clicar em qualquer ponto do
              canvas ou clique em <strong>💬</strong> no topo de qualquer card.
            </p>
          </div>
        ) : (
          visible.map((t) => <ThreadDrawerListItem key={t.id} thread={t} />)
        )}
      </div>
    </div>
  );
}

export const ThreadDrawer = Object.assign(ThreadDrawerRoot, {
  Header: ThreadDrawerHeader,
  List: ThreadDrawerList,
  Detail: ThreadDrawerDetail,
  DraftComposer: ThreadDrawerDraftComposer,
});

export function BoardThreadPanel({
  onFocusAnchor,
}: {
  onFocusAnchor: (anchor: ThreadAnchor) => void;
}) {
  const threads = useFrameboardStore((s) => s.board?.threads ?? EMPTY_THREADS);
  const activeThreadId = useFrameboardStore((s) => s.activeThreadId);
  const draftThreadAnchor = useFrameboardStore((s) => s.draftThreadAnchor);
  const openThreadDrawer = useFrameboardStore((s) => s.openThreadDrawer);
  const cancelDraftThread = useFrameboardStore((s) => s.cancelDraftThread);

  const activeThread = activeThreadId
    ? threads.find((t) => t.id === activeThreadId) || null
    : null;

  return (
    <ThreadDrawer onFocusAnchor={onFocusAnchor}>
      {draftThreadAnchor ? (
        <>
          <ThreadDrawer.Header title="Nova Thread" onBack={cancelDraftThread} />
          <ThreadDrawer.DraftComposer anchor={draftThreadAnchor} />
        </>
      ) : activeThread ? (
        <>
          <ThreadDrawer.Header
            title={activeThread.title || `Thread ${activeThread.id}`}
            onBack={() => openThreadDrawer(null)}
          />
          <ThreadDrawer.Detail thread={activeThread} />
        </>
      ) : (
        <>
          <ThreadDrawer.Header title="Threads" />
          <ThreadDrawer.List />
        </>
      )}
    </ThreadDrawer>
  );
}
