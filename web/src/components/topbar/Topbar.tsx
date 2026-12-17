import type { ReactNode } from 'react';
import type { SectionCard } from '../../types/board';

function TopbarRoot({ children }: { children: ReactNode }) {
  return (
    <header className="fixed top-0 right-0 left-0 z-30 flex h-[52px] items-center justify-between gap-3 border-b border-border bg-surface/95 px-3.5 shadow-card backdrop-blur-md">
      {children}
    </header>
  );
}

function TopbarLeft({ children }: { children: ReactNode }) {
  return <div className="flex shrink-0 items-center gap-2">{children}</div>;
}

function TopbarCenter({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 overflow-x-auto px-2">
      {children}
    </div>
  );
}

function TopbarRight({ children }: { children: ReactNode }) {
  return <div className="flex shrink-0 items-center gap-1.5">{children}</div>;
}

function TopbarBrand({ title, subtitle = 'Frameboard' }: { title: string; subtitle?: string }) {
  return (
    <div className="flex items-center gap-2 pr-1">
      <span className="h-2.5 w-2.5 rounded-full bg-accent" />
      <span className="text-sm font-extrabold tracking-tight text-ink">{title}</span>
      <span className="hidden text-xs font-medium text-ink-muted sm:inline">{subtitle}</span>
    </div>
  );
}

interface TopbarButtonProps {
  variant?: 'ghost' | 'secondary' | 'primary';
  title?: string;
  onClick: () => void;
  children: ReactNode;
}

function TopbarButton({ variant = 'ghost', title, onClick, children }: TopbarButtonProps) {
  const styles = {
    ghost: 'text-ink hover:bg-surface-subtle border-transparent',
    secondary: 'bg-surface-subtle text-ink border-border hover:border-accent/50',
    primary: 'bg-accent text-white border-transparent hover:bg-accent-hover',
  }[variant];

  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`h-8 cursor-pointer rounded-lg border px-2.5 text-xs font-semibold whitespace-nowrap transition ${styles}`}
    >
      {children}
    </button>
  );
}

function TopbarSectionPills({
  sections,
  onFocus,
}: {
  sections: SectionCard[];
  onFocus: (section: SectionCard) => void;
}) {
  return (
    <>
      {sections.map((s) => (
        <button
          key={s.id}
          type="button"
          onClick={() => onFocus(s)}
          className="cursor-pointer rounded-full border border-border bg-surface-subtle px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-ink-muted transition hover:border-accent hover:text-ink"
        >
          {s.shortTitle || s.title || 'Seção'}
        </button>
      ))}
    </>
  );
}

export const Topbar = Object.assign(TopbarRoot, {
  Left: TopbarLeft,
  Center: TopbarCenter,
  Right: TopbarRight,
  Brand: TopbarBrand,
  Button: TopbarButton,
  SectionPills: TopbarSectionPills,
});
