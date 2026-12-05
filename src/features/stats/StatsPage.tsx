import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCompletedWorkouts, useExerciseMap, useSettings } from '../../hooks/useData';
import { Empty, Header, Page, Section, Segmented, Stat } from '../../components/ui';
import { CountBars, HBars } from '../../components/charts';
import { completed, muscleStats, topExercises, workoutSetCount, workoutVolume, workoutsPerBucket, type Bucket } from '../../logic/stats';
import { PERIOD_LABELS, fmtDayMonth, fmtMonthYear, fmtRelativeDay, periodStart, type Period } from '../../logic/dates';
import { fmtNum } from '../../logic/units';
import { MUSCLE_LABELS } from '../../models/labels';

/**
 * Statistiques générales, purement informatives (aucun score).
 * Volume : exercices à charge (libre/machine) uniquement, converti dans l'unité par défaut.
 * Séries et fréquence : tous les exercices, attribués à leur muscle principal.
 */
export function StatsPage() {
  const nav = useNavigate();
  const settings = useSettings();
  const workouts = useCompletedWorkouts();
  const exMap = useExerciseMap();
  const [period, setPeriod] = useState<Period>('3m');
  const [bucket, setBucket] = useState<Bucket>('week');
  const unit = settings.defaultUnit;

  const from = periodStart(period);
  const data = useMemo(() => {
    const ws = completed(workouts ?? []);
    const inPeriod = ws.filter((w) => w.date >= from);
    return {
      inPeriod,
      muscles: muscleStats(ws, from, unit, exMap),
      top: topExercises(ws, from, 10),
      sets: inPeriod.reduce((a, w) => a + workoutSetCount(w), 0),
      volume: inPeriod.reduce((a, w) => a + workoutVolume(w, unit), 0),
    };
  }, [workouts, from, unit, exMap]);

  const buckets = useMemo(() => {
    const n = bucket === 'week' ? 12 : bucket === 'month' ? 12 : 5;
    return workoutsPerBucket(workouts ?? [], bucket, n).map((b) => ({
      label: bucket === 'week' ? fmtDayMonth(b.start) : bucket === 'month' ? new Date(b.start).toLocaleDateString('fr-CA', { month: 'short' }).replace('.', '') : String(new Date(b.start).getFullYear()),
      title: bucket === 'week' ? `Semaine du ${fmtDayMonth(b.start)}` : bucket === 'month' ? fmtMonthYear(b.start) : String(new Date(b.start).getFullYear()),
      value: b.count,
    }));
  }, [workouts, bucket]);

  if (!workouts) return <Page />;

  const musclesInPeriod = data.muscles.filter((m) => m.sets > 0);
  const nW = data.inPeriod.length;

  return (
    <Page>
      <Header title="Statistiques" back />
      {workouts.length === 0 ? (
        <Empty icon="chart" title="Aucune statistique" text="Les statistiques apparaîtront après votre première séance terminée." />
      ) : (
        <>
          <div className="mx-4 mt-2">
            <Segmented size="sm" value={period} onChange={setPeriod} options={(Object.keys(PERIOD_LABELS) as Period[]).map((p) => ({ value: p, label: PERIOD_LABELS[p] }))} />
          </div>
          <div className="mx-4 mt-3 grid grid-cols-3 gap-2">
            <Stat label="Séances" value={nW} />
            <Stat label="Séries" value={data.sets} />
            <Stat label={`Volume ${unit}`} value={fmtNum(data.volume, 0)} />
          </div>

          <Section title="Entraînements">
            <div className="rounded-2xl bg-card p-3">
              <Segmented
                size="sm"
                value={bucket}
                onChange={setBucket}
                options={[
                  { value: 'week', label: 'Par semaine' },
                  { value: 'month', label: 'Par mois' },
                  { value: 'year', label: 'Par année' },
                ]}
              />
              <div className="mt-2">
                <CountBars data={buckets} label={(v) => `${v} séance${v > 1 ? 's' : ''}`} />
              </div>
            </div>
          </Section>

          {nW === 0 ? (
            <div className="mx-4 mt-6 rounded-2xl bg-card px-4 py-4 text-[15px] text-muted">Aucune séance sur cette période.</div>
          ) : (
            <>
              <Section title="Séries par groupe musculaire" footer="Chaque exercice compte pour son muscle principal. Échauffements exclus.">
                <div className="rounded-2xl bg-card p-4">
                  <HBars rows={musclesInPeriod.map((m) => ({ key: m.muscle, label: MUSCLE_LABELS[m.muscle], value: m.sets }))} format={(v) => `${v}`} />
                </div>
              </Section>

              <Section title={`Volume par groupe musculaire (${unit})`} footer="Charge × répétitions, poids libres et machines uniquement : les exercices au poids du corps et assistés en sont exclus pour éviter des chiffres trompeurs.">
                <div className="rounded-2xl bg-card p-4">
                  {musclesInPeriod.some((m) => m.volume > 0) ? (
                    <HBars
                      rows={musclesInPeriod
                        .filter((m) => m.volume > 0)
                        .sort((a, b) => b.volume - a.volume)
                        .map((m) => ({ key: m.muscle, label: MUSCLE_LABELS[m.muscle], value: m.volume }))}
                      format={(v) => fmtNum(v, 0)}
                    />
                  ) : (
                    <div className="text-[15px] text-muted">Aucun exercice à charge sur cette période.</div>
                  )}
                </div>
              </Section>

              <Section title="Répartition des séances" footer="Part des séances de la période où le groupe a été travaillé (muscle principal).">
                <div className="rounded-2xl bg-card p-4">
                  <HBars
                    rows={[...musclesInPeriod].sort((a, b) => b.workouts - a.workouts).map((m) => ({ key: m.muscle, label: MUSCLE_LABELS[m.muscle], value: m.workouts, sub: `${Math.round((m.workouts / nW) * 100)} %` }))}
                    format={(v) => `${v} séance${v > 1 ? 's' : ''}`}
                  />
                </div>
              </Section>
            </>
          )}

          <Section title="Fréquence par groupe musculaire" footer="Fréquence moyenne sur la période ; dernier entraînement toutes périodes confondues.">
            <div className="divide-y divide-line overflow-hidden rounded-2xl bg-card">
              {[...data.muscles]
                .sort((a, b) => (b.lastDate ?? 0) - (a.lastDate ?? 0))
                .map((m) => (
                  <div key={m.muscle} className="flex items-center px-4 py-2.5">
                    <span className="flex-1 text-[16px]">{MUSCLE_LABELS[m.muscle]}</span>
                    <span className="w-24 text-right text-[15px] tnum">{m.workouts ? `${fmtNum(m.perWeek, 1)}×/sem.` : '—'}</span>
                    <span className="w-28 text-right text-[14px] text-muted">{m.lastDate ? fmtRelativeDay(m.lastDate) : '—'}</span>
                  </div>
                ))}
            </div>
          </Section>

          {data.top.length > 0 && (
            <Section title="Exercices les plus pratiqués">
              <div className="divide-y divide-line overflow-hidden rounded-2xl bg-card">
                {data.top.map((t, i) => (
                  <button key={t.exerciseId} className="flex w-full items-center gap-3 px-4 py-2.5 text-left active:bg-fill" onClick={() => nav(`/progression/exercice/${t.exerciseId}`)}>
                    <span className="w-5 text-[14px] text-muted tnum">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-[16px]">{exMap.get(t.exerciseId)?.name ?? t.name}</span>
                    <span className="text-[15px] text-muted tnum">{t.count}×</span>
                  </button>
                ))}
              </div>
            </Section>
          )}
        </>
      )}
    </Page>
  );
}
