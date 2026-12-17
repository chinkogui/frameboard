import type { ReactNode } from 'react';

function ToolbarRoot({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <nav
      aria-label="Ferramentas do Frameboard"
      className={`fixed bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-2xl border border-border bg-surface/95 px-2.5 py-1.5 shadow-float backdrop-blur-md ${className}`}
    >
      {children}
    </nav>
  );
}

function ToolbarGroup({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-1">{children}</div>;
}

interface ToolbarButtonProps {
  icon: ReactNode;
  label?: string;
  active?: boolean;
  disabled?: boolean;
  title?: string;
  onClick: () => void;
}

function ToolbarButton({
  icon,
  label,
  active = false,
  disabled = false,
  title,
  onClick,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
        active
          ? 'bg-accent text-white shadow-xs'
          : 'text-ink hover:bg-surface-subtle'
      }`}
    >
      <span className="text-sm leading-none">{icon}</span>
      {label && <span>{label}</span>}
    </button>
  );
}

function ToolbarSeparator() {
  return <div className="mx-1 h-5 w-px bg-border" />;
}

interface SwatchOption {
  color: string;
  title: string;
}

function ToolbarSwatches({
  colors,
  activeColor,
  onSelect,
}: {
  colors: SwatchOption[];
  activeColor: string;
  onSelect: (color: string) => void;
}) {
  return (
    <div className="flex items-center gap-1 px-1" title="Cor do traço">
      {colors.map((c) => {
        const isActive = c.color === activeColor;
        return (
          <button
            key={c.color}
            type="button"
            title={c.title}
            onClick={() => onSelect(c.color)}
            style={{ backgroundColor: c.color }}
            className={`h-4.5 w-4.5 cursor-pointer rounded-full transition ${
              isActive ? 'scale-115 ring-2 ring-ink ring-offset-2 ring-offset-surface' : 'opacity-80 hover:opacity-100'
            }`}
          />
        );
      })}
    </div>
  );
}

export const Toolbar = Object.assign(ToolbarRoot, {
  Group: ToolbarGroup,
  Button: ToolbarButton,
  Separator: ToolbarSeparator,
  Swatches: ToolbarSwatches,
});
