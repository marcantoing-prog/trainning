import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { workoutsWithExercise } from '../../data/repo';
import { Empty, Header, HeaderButton, Page, Section, Segmented, Stat, Toggle, cx } from '../../components/ui';
import { TrendChart } from '../../components/charts';
import { computeExerciseStats, exerciseSessions, hasLoadVolume, summarizeSession, type ExerciseSession } from '../../logic/stats';
import { PERIOD_LABELS, fmtRelativeDay, fmtShortDate, periodStart, type Period } from '../../logic/dates';
import { fmtNum } from '../../logic/units';
import type { ExerciseType, WeightUnit } from '../../models/types';
import { openVideo } from '../library/ExerciseDetailPage';

type Metric = 'weight' | 'reps' | 'volume' | 'totalReps';

function metricOptions(type: ExerciseType): { value: Metric; label: string }[] {
  if (type === 'assisted') return [{ value: 'weight', label: 'Assistance' }, { value: 'reps', label: 'Rép. max' }, { value: 'totalReps', label: 'Total rép.' }];
  if (type === 'bodyweight') return [{ value: 'reps', label: 'Rép. max' }, { value: 'totalReps', label: 'Total rép.' }, { value: 'weight', label: 'Lest' }];
  return [{ value: 'weight', label: 'Charge max' }, { value: 'reps', label: 'Rép. max' }, { value: 'volume', label: 'Volume' }];
}

function setText(w: number | null, r: number, type: ExerciseType, unit: WeightUnit) {
  if (w === null || (type === 'bodyweight' && w === 0)) return `${r} rép.`;
  return `${fmtNum(w)} ${unit} × ${r}`;
}

export function ExerciseProgressPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const ex = useLiveQuery(async () => (await db.exercises.get(id)) ?? null, [id]);
  const workouts = useLiveQuery(() => workoutsWithExercise(id), [id]);
  const [period, setPeriod] = useState<Period>('3m');
  const [includeWarmup, setIncludeWarmup] = useState(false);
  const [metricSel, setMetric] = useState<Metric | null>(null);
  const [historyLimit, setHistoryLimit] = useState(10);

  const latestEntry = useMemo(() => {
    let best: { date: number; name: string; unit: WeightUnit; type: ExerciseType } | null = null;
    for (const w of workouts ?? [])
      for (const e of w.exercises) if (e.exerciseId === id && w.status === 'completed' && (!best || w.date > best.date)) best = { date: w.date, name: e.name, unit: e.unit, type: e.type };
    return best;
  }, [workouts, id]);

  const unit: WeightUnit = ex?.unit ?? latestEntry?.unit ?? 'lb';
  const type: ExerciseType = ex?.type ?? latestEntry?.type ?? 'free';
  const name = ex?.name ?? latestEntry?.name ?? 'Exercice';

  const sessions = useMemo(() => (workouts ? exerciseSessions(workouts, id, unit, { includeWarmup }) : []), [workouts, id, unit, includeWarmup]);
  const stats = useMemo(() => computeExerciseStats(sessions, type), [sessions, type]);
  const from = periodStart(period);
  const inPeriod = sessions.filter((s) => s.date >= from);

  const options = metricOptions(type);
  const metric = metricSel && options.some((o) => o.value === metricSel) ? metricSel : options[0].value;
  const points = inPeriod
    .map((s) => {
      const sum = summarizeSession(s, type);
      const y = metric === 'weight' ? sum.topWeight : metric === 'reps' ? sum.maxReps : metric === 'volume' ? sum.volume : sum.totalReps;
      return y === null ? null : { x: s.date, y };
    })
    .filter((p): p is { x: number; y: number } => p !== null);
  const fmtMetric = (v: number) => (metric === 'weight' || metric === 'volume' ? `${fmtNum(v, metric === 'volume' ? 0 : 1)} ${unit}` : `${fmtNum(v, 0)} rép.`);

  if (ex === undefined || workouts === undefined) return <Page />;

  return (
    <Page>
      <Header
        title={name}
        subtitle={stats.count ? `${stats.count} séance${stats.count > 1 ? 's' : ''} · dernière ${fmtRelativeDay(stats.lastDate!)}` : undefined}
        back
        right={ex?.youtubeUrl ? <HeaderButton icon="video" label="Vidéo" onClick={() => openVideo(ex.youtubeUrl!)} /> : ex ? <HeaderButton icon="info" label="Fiche" onClick={() => nav(`/exercices/${ex.id}`)} /> : null}
      />

      {stats.count === 0 ? (
        <Empty icon="chart" title="Aucune donnée" text="Cet exercice n’a pas encore été réalisé dans une séance terminée." />
      ) : (
        <>
          <div className="mx-4 mt-2 grid grid-cols-2 gap-2">
            <Stat
              label={type === 'assisted' ? 'Assistance min.' : type === 'bodyweight' ? 'Lest max' : 'Charge max'}
              value={stats.topWeight === null ? '—' : `${fmtNum(stats.topWeight)} ${unit}`}
            />
            <Stat label="Rép. max (série)" value={stats.maxReps} />
            <Stat label="Réalisé" value={`${stats.count} fois`} sub={`depuis le ${fmtShortDate(stats.firstDate!)}`} />
            {hasLoadVolume(type) ? <Stat label="Volume total" value={`${fmtNum(stats.totalVolume, 0)}`} sub={unit} /> : <Stat label="Séries totales" value={stats.totalSets} />}
          </div>

          <Section title="Évolution">
            <div className="rounded-2xl bg-card p-3">
              <Segmented size="sm" value={metric} onChange={setMetric} options={options} />
              <div className="mt-3">
                <TrendChart data={points} format={fmtMetric} reversed={type === 'assisted' && metric === 'weight'} />
              </div>
              <Segmented size="sm" className="mt-2" value={period} onChange={setPeriod} options={(Object.keys(PERIOD_LABELS) as Period[]).map((p) => ({ value: p, label: PERIOD_LABELS[p] }))} />
            </div>
            <div className="mt-2 flex items-center justify-between px-1">
              <span className="text-[15px]">Inclure les échauffements</span>
              <Toggle checked={includeWarmup} onChange={setIncludeWarmup} label="Inclure les échauffements" />
            </div>
          </Section>

          <Section title="Records personnels">
            <div className="divide-y divide-line overflow-hidden rounded-2xl bg-card">
              {stats.records.map((r) => (
                <div key={r.label} className="flex items-center px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] text-muted">{r.label}</div>
                    <div className="text-[17px] font-semibold tnum">
                      {r.value !== undefined ? `${fmtNum(r.value, 0)} ${unit}` : r.weight !== null && !(type === 'bodyweight' && r.weight === 0) ? `${fmtNum(r.weight)} ${unit} × ${r.reps}` : `${r.reps} rép.`}
                    </div>
                  </div>
                  <span className="text-[14px] text-muted">{fmtShortDate(r.date)}</span>
                </div>
              ))}
            </div>
          </Section>

          {stats.repsAtWeight.length > 0 && !(type === 'bodyweight' && stats.repsAtWeight.every((x) => x.weight === 0)) && (
            <Section title={type === 'assisted' ? 'Répétitions max par assistance' : 'Répétitions max par charge'}>
              <div className="divide-y divide-line overflow-hidden rounded-2xl bg-card">
                {stats.repsAtWeight.slice(0, 10).map((r) => (
                  <div key={r.weight} className="flex items-center px-4 py-2.5 text-[16px] tnum">
                    <span className="w-28 font-semibold">
                      {fmtNum(r.weight)} {unit}
                    </span>
                    <span className="flex-1">{r.reps} rép.</span>
                    <span className="text-[14px] text-muted">{fmtShortDate(r.date)}</span>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {sessions.length >= 2 && <CompareSessions sessions={sessions} type={type} unit={unit} />}

          <Section title="Historique des séries">
            <div className="space-y-2">
              {[...sessions]
                .reverse()
                .slice(0, historyLimit)
                .map((s) => (
                  <button key={s.workoutId} className="press block w-full rounded-2xl bg-card px-4 py-3 text-left" onClick={() => nav(`/historique/${s.workoutId}`)}>
                    <div className="flex items-baseline justify-between">
                      <span className="text-[15px] font-semibold">{fmtShortDate(s.date)}</span>
                      <span className="truncate pl-2 text-[13px] text-muted">{s.workoutName}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {s.sets.map((x, i) => (
                        <span key={i} className={cx('rounded-lg px-2 py-1 text-[14px] tnum', x.warmup ? 'bg-accent-soft text-accent' : 'bg-fill')}>
                          {x.weight !== null && !(type === 'bodyweight' && x.weight === 0) ? `${fmtNum(x.weight)} × ${x.reps}` : `${x.reps} rép.`}
                        </span>
                      ))}
                    </div>
                  </button>
                ))}
            </div>
            {sessions.length > historyLimit && (
              <button className="mt-2 w-full py-3 text-[15px] text-accent" onClick={() => setHistoryLimit((l) => l + 20)}>
                Afficher plus
              </button>
            )}
          </Section>
        </>
      )}
    </Page>
  );
}

function CompareSessions({ sessions, type, unit }: { sessions: ExerciseSession[]; type: ExerciseType; unit: WeightUnit }) {
  const rev = [...sessions].reverse();
  const [aId, setA] = useState(rev[1].workoutId);
  const [bId, setB] = useState(rev[0].workoutId);
  const a = sessions.find((s) => s.workoutId === aId) ?? rev[1];
  const b = sessions.find((s) => s.workoutId === bId) ?? rev[0];
  const sa = summarizeSession(a, type);
  const sb = summarizeSession(b, type);
  const rows = Math.max(a.sets.length, b.sets.length);
  const sel = 'h-10 w-full rounded-xl bg-fill px-2 text-[15px] outline-none';
  const delta = (x: number, y: number, suffix: string, lowerIsBetter = false) => {
    const d = y - x;
    if (Math.abs(d) < 0.001) return <span className="text-muted">=</span>;
    const good = lowerIsBetter ? d < 0 : d > 0;
    return (
      <span className={good ? 'text-success' : 'text-muted'}>
        {d > 0 ? '+' : '−'}
        {fmtNum(Math.abs(d), 1)} {suffix}
      </span>
    );
  };

  return (
    <Section title="Comparer deux séances">
      <div className="rounded-2xl bg-card p-3">
        <div className="grid grid-cols-2 gap-2">
          <select className={sel} value={a.workoutId} onChange={(e) => setA(e.target.value)} aria-label="Première séance">
            {rev.map((s) => (
              <option key={s.workoutId} value={s.workoutId}>
                {fmtShortDate(s.date)}
              </option>
            ))}
          </select>
          <select className={sel} value={b.workoutId} onChange={(e) => setB(e.target.value)} aria-label="Seconde séance">
            {rev.map((s) => (
              <option key={s.workoutId} value={s.workoutId}>
                {fmtShortDate(s.date)}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[15px] tnum">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="contents">
              <span className="rounded-lg bg-fill px-2 py-1.5">{a.sets[i] ? setText(a.sets[i].weight, a.sets[i].reps, type, unit) : '—'}</span>
              <span className="rounded-lg bg-fill px-2 py-1.5">{b.sets[i] ? setText(b.sets[i].weight, b.sets[i].reps, type, unit) : '—'}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 space-y-1 border-t border-line pt-2 text-[14px]">
          {sa.topWeight !== null && sb.topWeight !== null && (
            <div className="flex justify-between">
              <span className="text-muted">{type === 'assisted' ? 'Assistance min.' : 'Charge max'}</span>
              {delta(sa.topWeight, sb.topWeight, unit, type === 'assisted')}
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-muted">Total répétitions</span>
            {delta(sa.totalReps, sb.totalReps, 'rép.')}
          </div>
          {hasLoadVolume(type) && (
            <div className="flex justify-between">
              <span className="text-muted">Volume</span>
              {delta(sa.volume, sb.volume, unit)}
            </div>
          )}
        </div>
      </div>
    </Section>
  );
}
