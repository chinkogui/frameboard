import { createContext, useContext, type ReactNode } from 'react';

interface ModalContextValue {
  onClose: () => void;
}

const ModalContext = createContext<ModalContextValue | null>(null);

function useModalContext() {
  const ctx = useContext(ModalContext);
  if (!ctx) throw new Error('Modal subcomponents must be used within <Modal>');
  return ctx;
}

interface ModalRootProps {
  open: boolean;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}

function ModalRoot({ open, onClose, className = '', children }: ModalRootProps) {
  if (!open) return null;
  return (
    <ModalContext.Provider value={{ onClose }}>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          className={`flex max-h-[90vh] flex-col overflow-hidden rounded-2xl border border-border bg-surface text-ink shadow-float ${className}`}
        >
          {children}
        </div>
      </div>
    </ModalContext.Provider>
  );
}

interface ModalHeaderProps {
  title: string;
  subtitle?: string;
  children?: ReactNode;
}

function ModalHeader({ title, subtitle, children }: ModalHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-subtle px-5 py-3.5">
      <div className="min-w-0">
        <h2 className="truncate text-base font-bold text-ink">{title}</h2>
        {subtitle && <p className="truncate text-xs text-ink-muted">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2">
        {children}
        <ModalCloseButton />
      </div>
    </div>
  );
}

function ModalCloseButton() {
  const { onClose } = useModalContext();
  return (
    <button
      type="button"
      onClick={onClose}
      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-sm text-ink-muted transition hover:bg-surface hover:text-ink"
      title="Fechar (Esc)"
    >
      ✕
    </button>
  );
}

function ModalBody({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={`min-h-0 flex-1 overflow-auto ${className}`}>{children}</div>;
}

function ModalFooter({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-subtle px-5 py-3 ${className}`}
    >
      {children}
    </div>
  );
}

export const Modal = Object.assign(ModalRoot, {
  Header: ModalHeader,
  Body: ModalBody,
  Footer: ModalFooter,
  CloseButton: ModalCloseButton,
});
