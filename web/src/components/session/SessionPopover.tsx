import { useEffect, useRef, useState } from 'react';
import { useFrameboardStore } from '../../store/useFrameboardStore';

export function SessionPopover() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const board = useFrameboardStore((s) => s.board);
  const session = useFrameboardStore((s) => s.session);
  const ensureSession = useFrameboardStore((s) => s.ensureSession);
  const showToast = useFrameboardStore((s) => s.showToast);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [open]);

  if (!board) return null;

  const state = session?.state || 'waiting';
  const dotClass =
    state === 'connected'
      ? 'bg-emerald-500'
      : state === 'busy'
        ? 'bg-amber-500'
        : 'bg-ink-muted/50';

  const statusLabel =
    state === 'connected'
      ? 'Agente conectado e ouvindo ao vivo'
      : state === 'busy'
        ? 'Agente ocupado (novas mensagens entram na fila)'
        : 'Aguardando sessão do agente conectar';

  const code = session?.code || '---';
  const cliCmd = `frameboard listen ${code}`;
  const agentPrompt = [
    `Conecte no Frameboard usando a sessão ${code} (board "${board.id}").`,
    `Rode em background: frameboard listen ${code}`,
    `Quando chegar um evento de thread, leia a mensagem e o contexto, execute o que for pedido e responda na mesma thread com:`,
    `frameboard thread reply ${board.id} <threadId> --text "sua resposta"`,
    `Depois volte a rodar "frameboard listen ${code}" para continuar ouvindo.`,
  ].join('\n');

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(label);
    } catch {
      showToast('Não foi possível copiar para a área de transferência');
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        title="Parear sessão de agente em tempo real"
        onClick={() => {
          if (!session) void ensureSession(false);
          setOpen((v) => !v);
        }}
        className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface-subtle px-2.5 text-xs font-semibold text-ink transition hover:border-accent"
      >
        <span className={`inline-block h-2 w-2 rounded-full ${dotClass}`} />
        <span className="font-mono text-[11px]">{session?.code || 'Sessão'}</span>
        {session && session.pendingCount > 0 && (
          <span className="rounded-full bg-amber-500/20 px-1.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
            {session.pendingCount}
          </span>
        )}
      </button>

      {open && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute top-10 right-0 z-50 w-[330px] rounded-xl border border-border bg-surface p-3.5 text-ink shadow-float"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-ink">
              Sessão Pareada
            </span>
            <button
              type="button"
              onClick={() => void ensureSession(true)}
              className="cursor-pointer rounded-md border border-border bg-surface-subtle px-2 py-0.5 text-[10px] font-semibold text-ink-muted hover:text-ink"
            >
              ↻ Novo código
            </button>
          </div>

          <div className="mb-3 flex items-center gap-2 rounded-lg border border-border bg-canvas px-3 py-2">
            <span className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${dotClass}`} />
            <div className="min-w-0 flex-1">
              <div className="font-mono text-sm font-bold tracking-wider text-ink">{code}</div>
              <div className="text-[11px] text-ink-muted">{statusLabel}</div>
            </div>
          </div>

          <div className="mb-3 rounded-lg border border-border/80 bg-surface-subtle px-2.5 py-2 font-mono text-[11px] text-ink">
            {cliCmd}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void copyText(agentPrompt, 'Prompt de pareamento copiado!')}
              className="flex-1 cursor-pointer rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-white transition hover:opacity-90"
            >
              Copiar prompt p/ Agente
            </button>
            <button
              type="button"
              onClick={() => void copyText(cliCmd, 'Comando CLI copiado!')}
              className="cursor-pointer rounded-lg border border-border bg-surface-subtle px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-accent"
            >
              CLI
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
