import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Chip, Empty, Header, HeaderButton, Page, SearchInput } from '../../components/ui';
import { useExercises } from '../../hooks/useData';
import { EQUIPMENT_LABELS, EQUIPMENTS, MUSCLE_LABELS, MUSCLES } from '../../models/labels';
import type { Equipment, MuscleGroup } from '../../models/types';
import { filterExercises } from './ExercisePicker';
import { ExerciseForm } from './ExerciseForm';
import { Icon } from '../../components/Icon';

export function LibraryPage() {
  const nav = useNavigate();
  const [showArchived, setShowArchived] = useState(false);
  const all = useExercises(showArchived);
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | null>(null);
  const [equipment, setEquipment] = useState<Equipment | null>(null);
  const [creating, setCreating] = useState(false);

  const list = useMemo(
    () => filterExercises((all ?? []).filter((e) => (showArchived ? e.archived : !e.archived)), q, muscle, equipment),
    [all, q, muscle, equipment, showArchived],
  );

  return (
    <Page>
      <Header title="Exercices" subtitle={all ? `${list.length} exercice${list.length > 1 ? 's' : ''}` : undefined} back right={<HeaderButton icon="plus" label="Nouvel exercice" onClick={() => setCreating(true)} />} />
      <div className="sticky top-[calc(env(safe-area-inset-top)+44px)] z-10 space-y-2 bg-bg/90 px-4 pt-1 pb-2 backdrop-blur-xl">
        <SearchInput value={q} onChange={setQ} />
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
          <Chip active={!muscle} onClick={() => setMuscle(null)}>
            Tous les muscles
          </Chip>
          {MUSCLES.map((m) => (
            <Chip key={m} active={muscle === m} onClick={() => setMuscle(muscle === m ? null : m)}>
              {MUSCLE_LABELS[m]}
            </Chip>
          ))}
        </div>
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
          <Chip active={!equipment} onClick={() => setEquipment(null)}>
            Tout l’équipement
          </Chip>
          {EQUIPMENTS.map((m) => (
            <Chip key={m} active={equipment === m} onClick={() => setEquipment(equipment === m ? null : m)}>
              {EQUIPMENT_LABELS[m]}
            </Chip>
          ))}
        </div>
      </div>

      <div className="mx-4 mt-2">
        {all && list.length === 0 ? (
          <Empty icon="search" title={showArchived ? 'Aucun exercice archivé' : 'Aucun exercice trouvé'} />
        ) : (
          <div className="divide-y divide-line overflow-hidden rounded-2xl bg-card">
            {list.map((e) => (
              <button key={e.id} className="flex min-h-[56px] w-full items-center gap-3 px-4 py-2 text-left active:bg-fill" onClick={() => nav(`/exercices/${e.id}`)}>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[17px]">{e.name}</div>
                  <div className="truncate text-[13px] text-muted">
                    {MUSCLE_LABELS[e.primaryMuscle]} · {EQUIPMENT_LABELS[e.equipment]}
                    {e.variantOf ? ' · variante' : ''}
                  </div>
                </div>
                {e.youtubeUrl && <Icon name="video" size={18} className="text-muted" />}
                <Icon name="chevronRight" size={18} className="text-muted/60" />
              </button>
            ))}
          </div>
        )}
        <button className="mt-4 w-full py-3 text-[15px] text-accent" onClick={() => setShowArchived((v) => !v)}>
          {showArchived ? 'Voir les exercices actifs' : 'Voir les exercices archivés'}
        </button>
      </div>

      <ExerciseForm open={creating} onClose={() => setCreating(false)} initialName={q.trim()} onSaved={(id) => nav(`/exercices/${id}`)} />
    </Page>
  );
}
