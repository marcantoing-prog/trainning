import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button, TextInput, cx } from './ui';

/**
 * Boîtes de dialogue globales (confirmation, saisie de texte) et toasts.
 * Usage : const { confirm, prompt, toast } = useDialogs();
 */

interface ConfirmOpts {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}
interface PromptOpts {
  title: string;
  message?: ReactNode;
  initial?: string;
  placeholder?: string;
  confirmLabel?: string;
}

interface Ctx {
  confirm: (o: ConfirmOpts) => Promise<boolean>;
  prompt: (o: PromptOpts) => Promise<string | null>;
  toast: (msg: string) => void;
}

const DialogCtx = createContext<Ctx | null>(null);

type State =
  | { kind: 'confirm'; opts: ConfirmOpts; resolve: (v: boolean) => void }
  | { kind: 'prompt'; opts: PromptOpts; resolve: (v: string | null) => void; value: string };

export function DialogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const confirm = useCallback((opts: ConfirmOpts) => new Promise<boolean>((resolve) => setState({ kind: 'confirm', opts, resolve })), []);
  const prompt = useCallback(
    (opts: PromptOpts) => new Promise<string | null>((resolve) => setState({ kind: 'prompt', opts, resolve, value: opts.initial ?? '' })),
    [],
  );
  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToastMsg(null), 2200);
  }, []);

  const close = (v: boolean | string | null) => {
    if (!state) return;
    if (state.kind === 'confirm') state.resolve(v as boolean);
    else state.resolve(v as string | null);
    setState(null);
  };

  return (
    <DialogCtx.Provider value={{ confirm, prompt, toast }}>
      {children}
      {state &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex items-center justify-center px-6">
            <div className="anim-fade absolute inset-0 bg-black/45" onClick={() => close(state.kind === 'confirm' ? false : null)} />
            <div role="alertdialog" aria-modal="true" className="anim-fade relative w-full max-w-[340px] rounded-[20px] bg-card p-5 shadow-2xl">
              <div className="text-[18px] font-semibold">{state.opts.title}</div>
              {state.opts.message && <div className="mt-1.5 text-[15px] leading-snug text-muted">{state.opts.message}</div>}
              {state.kind === 'prompt' && (
                <form
                  className="mt-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (state.value.trim()) close(state.value.trim());
                  }}
                >
                  <TextInput
                    autoFocus
                    value={state.value}
                    placeholder={state.opts.placeholder}
                    onChange={(e) => setState({ ...state, value: e.target.value })}
                    enterKeyHint="done"
                  />
                </form>
              )}
              <div className="mt-5 flex gap-2">
                <Button variant="secondary" block onClick={() => close(state.kind === 'confirm' ? false : null)}>
                  {state.kind === 'confirm' ? state.opts.cancelLabel ?? 'Annuler' : 'Annuler'}
                </Button>
                <Button
                  variant={state.kind === 'confirm' && state.opts.destructive ? 'danger' : 'primary'}
                  block
                  disabled={state.kind === 'prompt' && !state.value.trim()}
                  onClick={() => close(state.kind === 'confirm' ? true : state.value.trim())}
                >
                  {state.opts.confirmLabel ?? 'OK'}
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
      {createPortal(
        <div
          aria-live="polite"
          className={cx(
            'pointer-events-none fixed inset-x-0 z-[70] flex justify-center px-6 transition-all duration-200',
            toastMsg ? 'opacity-100' : 'translate-y-2 opacity-0',
          )}
          style={{ bottom: 'calc(var(--tabbar-h) + env(safe-area-inset-bottom) + 16px)' }}
        >
          {toastMsg && <div className="rounded-full bg-ink px-4 py-2.5 text-[15px] font-medium text-bg shadow-lg">{toastMsg}</div>}
        </div>,
        document.body,
      )}
    </DialogCtx.Provider>
  );
}

export function useDialogs(): Ctx {
  const c = useContext(DialogCtx);
  if (!c) throw new Error('DialogProvider manquant');
  return c;
}
