import { useEffect, useState } from 'react';

/**
 * Valeur locale affichée immédiatement pendant qu'une écriture en base se termine.
 * Revient automatiquement à la source dès que la base reflète la modification
 * (évite tout « retour en arrière » visuel).
 */
export function useOptimistic<T>(source: T | undefined): [T | undefined, (v: T) => void] {
  const [local, setLocal] = useState<T | null>(null);
  useEffect(() => {
    if (local !== null && source !== undefined && JSON.stringify(source) === JSON.stringify(local)) setLocal(null);
  }, [source, local]);
  return [local ?? source, setLocal];
}
