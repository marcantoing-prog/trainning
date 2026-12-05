import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from './Icon';
import { cx } from './ui';

/** Feuille modale ancrée en bas de l'écran (style iOS). */
export function Sheet({
  open,
  onClose,
  title,
  children,
  full,
  right,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  full?: boolean;
  right?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      <div className="anim-fade absolute inset-0 bg-black/45" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className={cx(
          'anim-sheet pb-safe relative flex max-h-[92dvh] flex-col rounded-t-[22px] bg-bg shadow-2xl',
          full && 'h-[92dvh]',
        )}
      >
        <div className="flex shrink-0 justify-center pt-2">
          <div className="h-1.5 w-10 rounded-full bg-muted/30" />
        </div>
        {(title || right) && (
          <div className="flex shrink-0 items-center gap-2 px-4 pt-1 pb-2">
            <div className="min-w-0 flex-1 truncate text-[19px] font-semibold">{title}</div>
            {right}
            <button onClick={onClose} className="press flex h-9 w-9 items-center justify-center rounded-full bg-fill text-muted" aria-label="Fermer">
              <Icon name="x" size={18} />
            </button>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export interface SheetAction {
  label: string;
  icon?: IconName;
  danger?: boolean;
  onClick: () => void;
  hidden?: boolean;
}

/** Menu d'actions (feuille d'actions iOS). */
export function ActionSheet({ open, onClose, title, actions }: { open: boolean; onClose: () => void; title?: string; actions: SheetAction[] }) {
  return (
    <Sheet open={open} onClose={onClose}>
      <div className="px-3 pt-1 pb-3">
        {title && <div className="px-2 pb-2 text-center text-[14px] text-muted">{title}</div>}
        <div className="divide-y divide-line overflow-hidden rounded-2xl bg-card">
          {actions
            .filter((a) => !a.hidden)
            .map((a) => (
              <button
                key={a.label}
                className={cx('flex h-[54px] w-full items-center gap-3 px-4 text-left text-[17px] active:bg-fill', a.danger ? 'text-danger' : 'text-ink')}
                onClick={() => {
                  onClose();
                  a.onClick();
                }}
              >
                {a.icon && <Icon name={a.icon} size={20} className={a.danger ? 'text-danger' : 'text-muted'} />}
                {a.label}
              </button>
            ))}
        </div>
        <button className="mt-2 h-[54px] w-full rounded-2xl bg-card text-[17px] font-semibold text-accent active:bg-fill" onClick={onClose}>
          Annuler
        </button>
      </div>
    </Sheet>
  );
}
