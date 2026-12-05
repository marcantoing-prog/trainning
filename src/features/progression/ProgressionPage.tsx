import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCompletedWorkouts, useExerciseMap } from '../../hooks/useData';
import { Empty, Header, List, Page, Row, SearchInput, Section } from '../../components/ui';
import { fmtRelativeDay } from '../../logic/dates';
import { norm } from '../library/ExercisePicker';
import { countedSets } from '../../logic/stats';
import { MUSCLE_LABELS } from '../../models/labels';

export function ProgressionPage() {
  const nav = useNavigate();
  const workouts = useCompletedWorkouts();
  const exMap = useExerciseMap();
  const [q, setQ] = useState('');

  const items = useMemo(() => {
    const m = new Map<string, { id: string; name: string; count: number; last: number; muscle: string }>();
    for (const w of workouts ?? []) {
      const seen = new Set<string>();
      for (const e of w.exercises) {
        if (e.skipped || seen.has(e.exerciseId) || !countedSets(e.sets).length) continue;
        seen.add(e.exerciseId);
        const cur = m.get(e.exerciseId);
        // Séances triées de la plus récente à la plus ancienne : la première rencontrée donne nom et date
        if (cur) cur.count++;
        else m.set(e.exerciseId, { id: e.exerciseId, name: e.name, count: 1, last: w.date, muscle: e.primaryMuscle });
      }
    }
    return [...m.values()]
      .map((x) => ({ ...x, name: exMap.get(x.id)?.name ?? x.name, muscle: exMap.get(x.id)?.primaryMuscle ?? x.muscle }))
      .sort((a, b) => b.last - a.last);
  }, [workouts, exMap]);

  const filtered = items.filter((i) => norm(i.name).includes(norm(q.trim())));

  return (
    <Page>
      <Header title="Progression" />
      <Section>
        <List>
          <Row title="Statistiques générales" subtitle="Fréquence, volume et séries par groupe musculaire" icon="chart" onClick={() => nav('/statistiques')} />
        </List>
      </Section>

      {workouts && items.length === 0 ? (
        <Empty icon="chart" title="Pas encore de progression" text="Terminez une première séance : chaque exercice réalisé aura ici sa courbe, ses records et son historique." />
      ) : (
        <Section title="Exercices réalisés">
          {items.length > 8 && (
            <div className="mb-2">
              <SearchInput value={q} onChange={setQ} placeholder="Rechercher un exercice" />
            </div>
          )}
          <List>
            {filtered.map((i) => (
              <Row
                key={i.id}
                title={i.name}
                subtitle={`${MUSCLE_LABELS[i.muscle as keyof typeof MUSCLE_LABELS] ?? ''} · ${i.count} séance${i.count > 1 ? 's' : ''} · ${fmtRelativeDay(i.last)}`}
                onClick={() => nav(`/progression/exercice/${i.id}`)}
              />
            ))}
          </List>
        </Section>
      )}
    </Page>
  );
}
