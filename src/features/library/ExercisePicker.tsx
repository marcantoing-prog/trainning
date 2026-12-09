import { useMemo, useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { Chip, SearchInput, cx } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { useExercises } from '../../hooks/useData';
import { MUSCLE_LABELS, MUSCLES, EQUIPMENT_LABELS } from '../../models/labels';
import type { Exercise, MuscleGroup } from '../../models/types';
import { ExerciseForm } from './ExerciseForm';
import { db } from '../../data/db';
import { FRENCH_NAMES } from '../../data/seed';

/** Normalise pour une recherche insensible aux accents et à la casse. */
export function norm(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

export function filterExercises(list: Exercise[], q: string, muscle: MuscleGroup | null, equipment?: string | null): Exercise[] {
  const words = norm(q).split(/\s+/).filter(Boolean);
  return list.filter(
    (e) =>
      (!muscle || e.primaryMuscle === muscle || e.secondaryMuscles.includes(muscle)) &&
      (!equipment || e.equipment === equipment) &&
      words.every((w) => norm(e.name).includes(w) || norm(FRENCH_NAMES[e.id] ?? '').includes(w)),
  );
}

/** Sélection d'un exercice (ajout ou remplacement). */
export function ExercisePicker({
  open,
  onClose,
  onPick,
  title = 'Ajouter un exercice',
  replacing,
  excludeIds = [],
}: {
  open: boolean;
  onClose: () => void;
  onPick: (e: Exercise) => void;
  title?: string;
  replacing?: Exercise | null;
  excludeIds?: string[];
}) {
  const all = useExercises();
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | null>(null);
  const [creating, setCreating] = useState(false);

  const list = useMemo(() => filterExercises((all ?? []).filter((e) => !excludeIds.includes(e.id)), q, muscle), [all, q, muscle, excludeIds]);

  // En remplacement : variantes et exercices du même muscle d'abord
  const suggestions = useMemo(() => {
    if (!replacing || q || muscle) return [];
    const root = replacing.variantOf ?? replacing.id;
    return (all ?? [])
      .filter((e) => e.id !== replacing.id && (e.id === root || e.variantOf === root || e.primaryMuscle === replacing.primaryMuscle))
      .sort((a, b) => Number(b.variantOf === root || b.id === root) - Number(a.variantOf === root || a.id === root))
      .slice(0, 12);
  }, [all, replacing, q, muscle]);

  const pick = (e: Exercise) => {
    onPick(e);
    setQ('');
    setMuscle(null);
    onClose();
  };

  return (
    <>
      <Sheet open={open} onClose={onClose} title={title} full>
        <div className="sticky top-0 z-10 space-y-2 bg-bg px-4 pb-2">
          <SearchInput value={q} onChange={setQ} placeholder="Rechercher un exercice" />
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
            <Chip active={!muscle} onClick={() => setMuscle(null)}>
              Tous
            </Chip>
            {MUSCLES.map((m) => (
              <Chip key={m} active={muscle === m} onClick={() => setMuscle(muscle === m ? null : m)}>
                {MUSCLE_LABELS[m]}
              </Chip>
            ))}
          </div>
        </div>
        <div className="px-4 pb-6">
          <button
            className="press mb-3 flex h-12 w-full items-center gap-3 rounded-2xl bg-card px-4 text-left text-[17px] font-medium text-accent"
            onClick={() => setCreating(true)}
          >
            <Icon name="plus" size={20} />
            {q.trim() ? `Créer « ${q.trim()} »` : 'Créer un exercice'}
          </button>

          {suggestions.length > 0 && (
            <>
              <div className="mb-1.5 px-1 text-[13px] font-medium text-muted uppercase">Suggestions</div>
              <ExList items={suggestions} onPick={pick} rootId={replacing?.variantOf ?? replacing?.id} />
              <div className="mt-5 mb-1.5 px-1 text-[13px] font-medium text-muted uppercase">Tous les exercices</div>
            </>
          )}
          {list.length ? <ExList items={list} onPick={pick} /> : <div className="py-8 text-center text-muted">Aucun exercice trouvé.</div>}
        </div>
      </Sheet>
      <ExerciseForm
        open={creating}
        onClose={() => setCreating(false)}
        initialName={q.trim()}
        onSaved={async (id) => {
          const e = await db.exercises.get(id);
          if (e) pick(e);
        }}
      />
    </>
  );
}

function ExList({ items, onPick, rootId }: { items: Exercise[]; onPick: (e: Exercise) => void; rootId?: string }) {
  return (
    <div className="divide-y divide-line overflow-hidden rounded-2xl bg-card">
      {items.map((e) => (
        <button key={e.id} className="flex min-h-[56px] w-full items-center gap-3 px-4 py-2 text-left active:bg-fill" onClick={() => onPick(e)}>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[17px]">{e.name}</div>
            <div className="truncate text-[13px] text-muted">
              {MUSCLE_LABELS[e.primaryMuscle]} · {EQUIPMENT_LABELS[e.equipment]}
              {rootId && (e.variantOf === rootId || e.id === rootId) ? ' · variante' : ''}
            </div>
          </div>
          <span className={cx('text-[13px] text-muted uppercase')}>{e.unit}</span>
        </button>
      ))}
    </div>
  );
}
