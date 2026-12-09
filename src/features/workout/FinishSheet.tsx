import type { ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { Button } from '../../components/ui';
import type { Workout } from '../../models/types';

/**
 * Écran de fin de séance (route #/bravo/:id).
 *
 * Philosophie : une séance terminée est toujours une réussite, quelle que soit
 * sa durée ou son contenu. Aucun pourcentage, aucune série « manquante »,
 * aucune comparaison avec les séances précédentes.
 */

const MESSAGES = [
  'Bravo ! Tu as pris du temps pour toi aujourd’hui. Chaque séance compte.',
  'Bien joué ! Tu as bougé aujourd’hui, et c’est ça qui compte.',
  'Bravo ! Une séance de plus pour ta régularité. Chaque séance compte.',
];

export function formatDuration(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60_000));
  if (min < 1) return '< 1 min';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

export function finishSummary(w: Workout) {
  const exercises = w.exercises.filter((e) => e.sets.some((s) => s.done)).length;
  const sets = w.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);
  const duration = w.finishedAt ? w.finishedAt - w.date : null;
  return { exercises, sets, duration };
}

export function FinishScreen() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const w = useLiveQuery(async () => (await db.workouts.get(id)) ?? null, [id]);

  if (w === undefined) return <div className="min-h-dvh" />;
  const summary = w ? finishSummary(w) : null;
  const message = MESSAGES[(w?.date ?? 0) % MESSAGES.length];

  return (
    <div className="pt-safe scroll-area flex min-h-dvh flex-col items-center px-6 text-center">
      <div className="anim-fade flex w-full max-w-sm flex-1 flex-col items-center justify-center py-10">
        <div className="text-[64px] leading-none" aria-hidden="true">
          🎉
        </div>
        <h1 className="mt-5 text-[28px] leading-tight font-bold tracking-tight">Entraînement terminé !</h1>
        <p className="mt-3 text-[17px] leading-snug text-muted">{message}</p>

        {summary && (
          <div className="mt-8 flex w-full gap-2">
            {summary.duration !== null && <Tile label="Durée" value={formatDuration(summary.duration)} />}
            {summary.exercises > 0 && <Tile label={summary.exercises > 1 ? 'Exercices' : 'Exercice'} value={summary.exercises} />}
            {summary.sets > 0 && <Tile label={summary.sets > 1 ? 'Séries' : 'Série'} value={summary.sets} />}
          </div>
        )}

        <Button block size="lg" className="mt-10" icon="home" onClick={() => nav('/', { replace: true })}>
          Retour à l’accueil
        </Button>
        {w && w.exercises.length > 0 && (
          <button className="mt-3 py-2 text-[15px] text-accent" onClick={() => nav(`/historique/${w.id}`, { replace: true })}>
            Voir le détail de la séance
          </button>
        )}
      </div>
    </div>
  );
}

function Tile({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex-1 rounded-2xl bg-card px-2 py-3">
      <div className="text-[20px] font-semibold tnum">{value}</div>
      <div className="text-[13px] text-muted">{label}</div>
    </div>
  );
}
