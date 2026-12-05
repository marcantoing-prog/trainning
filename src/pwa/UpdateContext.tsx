import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

/**
 * Gestion des mises à jour de l'application (service worker).
 * - La nouvelle version est téléchargée automatiquement quand l'app est en ligne.
 * - Elle n'est activée QUE sur action de l'utilisateur, et jamais pendant une séance.
 * - Les données (IndexedDB) ne sont jamais touchées par une mise à jour.
 */
interface UpdateCtx {
  needRefresh: boolean;
  apply: () => void;
  dismiss: () => void;
  check: () => Promise<boolean | null>;
}

const Ctx = createContext<UpdateCtx>({ needRefresh: false, apply: () => {}, dismiss: () => {}, check: async () => null });

export function UpdateProvider({ children }: { children: ReactNode }) {
  const regRef = useRef<ServiceWorkerRegistration | undefined>(undefined);
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      regRef.current = reg;
    },
  });

  const check = useCallback(async () => {
    const reg = regRef.current;
    if (!reg || !navigator.onLine) return null;
    try {
      await reg.update();
      return true;
    } catch {
      return null;
    }
  }, []);

  // Vérifie au retour au premier plan et toutes les heures
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && void check();
    document.addEventListener('visibilitychange', onVisible);
    const t = window.setInterval(() => void check(), 60 * 60 * 1000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(t);
    };
  }, [check]);

  return (
    <Ctx.Provider
      value={{
        needRefresh,
        apply: () => void updateServiceWorker(true),
        dismiss: () => setNeedRefresh(false),
        check,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAppUpdate(): UpdateCtx {
  return useContext(Ctx);
}
