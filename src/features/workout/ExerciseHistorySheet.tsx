import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/ui';
import { workoutsWithExercise } from '../../data/repo';
import { computeExerciseStats, exerciseSessions } from '../../logic/stats';
import { fmtShortDate } from '../../logic/dates';
import { fmtNum } from '../../logic/units';
import type { ExerciseType, WeightUnit } from '../../models/types';

/** Historique rapide d'un exercice, consultable sans quitter la séance. */
export function ExerciseHistorySheet({
  open,
  onClose,
  exerciseId,
  name,
  unit,
  type,
  excludeId,
}: {
  open: boolean;
  onClose: () => void;
  exerciseId: string;
  name: string;
  unit: WeightUnit;
  type: ExerciseType;
  excludeId?: string;
}) {
  const nav = useNavigate();
  const sessions = useLiveQuery(
    async () => (open ? exerciseSessions((await workoutsWithExercise(exerciseId)).filter((w) => w.id !== excludeId), exerciseId, unit, { includeWarmup: true }) : []),
    [open, exerciseId, unit, excludeId],
  );
  const stats = sessions ? computeExerciseStats(sessions.map((s) => ({ ...s, sets: s.sets.filter((x) => !x.warmup) })).filter((s) => s.sets.length), type) : null;
  const recent = (sessions ?? []).slice(-8).reverse();

  return (
    <Sheet open={open} onClose={onClose} title={name}>
      <div className="px-4 pb-6">
        {sessions && sessions.length === 0 && <div className="py-8 text-center text-muted">Aucun historique pour cet exercice.</div>}
        {stats && stats.records.length > 0 && (
          <div className="mb-4 grid grid-cols-2 gap-2">
            {stats.records.slice(0, 2).map((r) => (
              <div key={r.label} className="rounded-2xl bg-card px-3 py-2.5">
                <div className="text-[12px] text-muted">{r.label}</div>
                <div className="text-[17px] font-semibold tnum">
                  {r.weight !== null ? `${fmtNum(r.weight)} ${unit} × ${r.reps}` : r.value !== undefined ? `${fmtNum(r.value, 0)} ${unit}` : `${r.reps} rép.`}
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="space-y-2">
          {recent.map((s) => (
            <div key={s.workoutId} className="rounded-2xl bg-card px-4 py-3">
              <div className="flex items-baseline justify-between">
                <span className="text-[15px] font-semibold">{fmtShortDate(s.date)}</span>
                <span className="truncate pl-2 text-[13px] text-muted">{s.workoutName}</span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {s.sets.map((x, i) => (
                  <span key={i} className={`rounded-lg px-2 py-1 text-[14px] tnum ${x.warmup ? 'bg-accent-soft text-accent' : 'bg-fill'}`}>
                    {x.weight !== null && !(type === 'bodyweight' && x.weight === 0) ? `${fmtNum(x.weight)} × ${x.reps}` : `${x.reps} rép.`}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
        {sessions && sessions.length > 0 && (
          <Button
            variant="secondary"
            block
            icon="chart"
            className="mt-4"
            onClick={() => {
              onClose();
              nav(`/progression/exercice/${exerciseId}`);
            }}
          >
            Voir la progression complète
          </Button>
        )}
      </div>
    </Sheet>
  );
}
