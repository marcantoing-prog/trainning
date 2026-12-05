/**
 * Fonctions pures de calcul des statistiques.
 *
 * Conventions (cohérentes dans toute l'application) :
 * - Seules les séries VALIDÉES (done) des séances TERMINÉES sont comptées.
 * - Les séries d'échauffement sont exclues par défaut.
 * - Le « volume » (charge × répétitions) n'est calculé QUE pour les exercices
 *   en poids libre et à la machine. Pour le poids du corps (lest) et les
 *   exercices assistés (assistance), le volume en charge serait trompeur :
 *   ils comptent pour les séries et les répétitions, pas pour le volume.
 * - Pour les exercices assistés, une assistance PLUS FAIBLE est meilleure.
 * - Un groupe musculaire est attribué à un exercice via son muscle principal.
 */
import type { Exercise, ExerciseType, MuscleGroup, WeightUnit, Workout, WorkoutSet } from '../models/types';
import { convertWeight } from './units';
import { startOfMonth, startOfWeek, startOfYear, addDays, addMonths } from './dates';

export interface StatOptions {
  includeWarmup?: boolean;
}

export function hasLoadVolume(type: ExerciseType): boolean {
  return type === 'free' || type === 'machine';
}

export function countedSets(sets: WorkoutSet[], opts: StatOptions = {}): WorkoutSet[] {
  return sets.filter((s) => s.done && (opts.includeWarmup || !s.warmup) && (s.reps ?? 0) > 0);
}

export function setVolume(s: WorkoutSet, type: ExerciseType): number {
  if (!hasLoadVolume(type)) return 0;
  return (s.weight ?? 0) * (s.reps ?? 0);
}

/** Une séance d'un exercice donné (fusionne si l'exercice apparaît deux fois). */
export interface ExerciseSession {
  workoutId: string;
  workoutName: string;
  date: number;
  type: ExerciseType;
  /** Séries comptées, poids convertis dans l'unité cible */
  sets: { weight: number | null; reps: number; warmup: boolean }[];
}

export function completed(workouts: Workout[]): Workout[] {
  return workouts.filter((w) => w.status === 'completed');
}

/** Séances d'un exercice, triées de la plus ancienne à la plus récente. */
export function exerciseSessions(
  workouts: Workout[],
  exerciseId: string,
  unit: WeightUnit,
  opts: StatOptions = {},
): ExerciseSession[] {
  const out: ExerciseSession[] = [];
  for (const w of completed(workouts)) {
    const entries = w.exercises.filter((e) => e.exerciseId === exerciseId && !e.skipped);
    if (!entries.length) continue;
    const sets: ExerciseSession['sets'] = [];
    for (const e of entries) {
      for (const s of countedSets(e.sets, opts)) {
        sets.push({
          weight: s.weight === null ? null : convertWeight(s.weight, e.unit, unit),
          reps: s.reps ?? 0,
          warmup: s.warmup,
        });
      }
    }
    if (!sets.length) continue;
    out.push({ workoutId: w.id, workoutName: w.name, date: w.date, type: entries[0].type, sets });
  }
  return out.sort((a, b) => a.date - b.date);
}

export interface SessionSummary {
  date: number;
  workoutId: string;
  /** Charge max (libre/machine/lest) ou assistance min (assisté) */
  topWeight: number | null;
  maxReps: number;
  totalReps: number;
  volume: number;
  setCount: number;
}

export function summarizeSession(s: ExerciseSession, type: ExerciseType): SessionSummary {
  const weights = s.sets.map((x) => x.weight).filter((x): x is number => x !== null);
  let topWeight: number | null = null;
  if (weights.length) topWeight = type === 'assisted' ? Math.min(...weights) : Math.max(...weights);
  if (type === 'bodyweight' && topWeight === 0) topWeight = null;
  return {
    date: s.date,
    workoutId: s.workoutId,
    topWeight,
    maxReps: Math.max(0, ...s.sets.map((x) => x.reps)),
    totalReps: s.sets.reduce((a, x) => a + x.reps, 0),
    volume: hasLoadVolume(type) ? s.sets.reduce((a, x) => a + (x.weight ?? 0) * x.reps, 0) : 0,
    setCount: s.sets.length,
  };
}

export interface RecordEntry {
  label: string;
  weight: number | null;
  reps: number | null;
  value?: number;
  date: number;
}

export interface ExerciseStats {
  count: number;
  lastDate: number | null;
  firstDate: number | null;
  topWeight: number | null;
  maxReps: number;
  totalVolume: number;
  totalSets: number;
  /** Pour chaque charge : nombre max de répétitions (trié par charge décroissante) */
  repsAtWeight: { weight: number; reps: number; date: number }[];
  records: RecordEntry[];
  summaries: SessionSummary[];
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;

export function computeExerciseStats(sessions: ExerciseSession[], type: ExerciseType): ExerciseStats {
  const summaries = sessions.map((s) => summarizeSession(s, type));
  const repsMap = new Map<number, { reps: number; date: number }>();
  let topWeight: number | null = null;
  let topWeightSet: { weight: number; reps: number; date: number } | null = null;
  let maxRepsSet: { weight: number | null; reps: number; date: number } | null = null;
  let totalSets = 0;

  for (const s of sessions) {
    for (const set of s.sets) {
      totalSets++;
      if (!maxRepsSet || set.reps > maxRepsSet.reps) maxRepsSet = { weight: set.weight, reps: set.reps, date: s.date };
      if (set.weight === null) continue;
      const w = r3(set.weight);
      const prev = repsMap.get(w);
      if (!prev || set.reps > prev.reps) repsMap.set(w, { reps: set.reps, date: s.date });
      const better =
        topWeight === null ||
        (type === 'assisted' ? w < topWeight : w > topWeight) ||
        (w === topWeight && topWeightSet !== null && set.reps > topWeightSet.reps);
      if (better && !(type === 'bodyweight' && w === 0)) {
        topWeight = w;
        topWeightSet = { weight: w, reps: set.reps, date: s.date };
      }
    }
  }

  const repsAtWeight = [...repsMap.entries()]
    .map(([weight, v]) => ({ weight, reps: v.reps, date: v.date }))
    .sort((a, b) => (type === 'assisted' ? a.weight - b.weight : b.weight - a.weight));

  const records: RecordEntry[] = [];
  if (topWeightSet) {
    const label = type === 'assisted' ? 'Assistance minimale' : type === 'bodyweight' ? 'Lest maximal' : 'Charge maximale';
    records.push({ label, weight: topWeightSet.weight, reps: topWeightSet.reps, date: topWeightSet.date });
  }
  if (maxRepsSet) {
    records.push({ label: 'Répétitions max (une série)', weight: maxRepsSet.weight, reps: maxRepsSet.reps, date: maxRepsSet.date });
  }
  if (hasLoadVolume(type) && summaries.length) {
    const best = summaries.reduce((a, b) => (b.volume > a.volume ? b : a));
    if (best.volume > 0) records.push({ label: 'Volume max (une séance)', weight: null, reps: null, value: best.volume, date: best.date });
  } else if (summaries.length) {
    const best = summaries.reduce((a, b) => (b.totalReps > a.totalReps ? b : a));
    records.push({ label: 'Répétitions max (une séance)', weight: null, reps: best.totalReps, date: best.date });
  }

  return {
    count: sessions.length,
    lastDate: sessions.length ? sessions[sessions.length - 1].date : null,
    firstDate: sessions.length ? sessions[0].date : null,
    topWeight,
    maxReps: maxRepsSet?.reps ?? 0,
    totalVolume: summaries.reduce((a, s) => a + s.volume, 0),
    totalSets,
    repsAtWeight,
    records,
    summaries,
  };
}

/** Meilleures performances AVANT une séance (pour signaler discrètement un record). */
export interface PriorBest {
  hasHistory: boolean;
  topWeight: number | null;
  maxReps: number;
  repsAtWeight: { weight: number; reps: number }[];
}

export function priorBest(sessions: ExerciseSession[], type: ExerciseType): PriorBest {
  const st = computeExerciseStats(sessions, type);
  return { hasHistory: sessions.length > 0, topWeight: st.topWeight, maxReps: st.maxReps, repsAtWeight: st.repsAtWeight };
}

/** Une série validée constitue-t-elle un record par rapport à l'historique précédent ? */
export function isRecordSet(weight: number | null, reps: number | null, type: ExerciseType, best: PriorBest): boolean {
  if (!best.hasHistory || !reps || reps <= 0) return false;
  if (type === 'bodyweight') {
    const w = weight ?? 0;
    if (w > 0 && (best.topWeight === null || w > best.topWeight)) return true;
    const ref = best.repsAtWeight.filter((x) => x.weight >= w).map((x) => x.reps);
    return ref.length ? reps > Math.max(...ref) : reps > best.maxReps;
  }
  if (weight === null) return false;
  if (type === 'assisted') {
    if (best.topWeight === null || weight < best.topWeight) return true;
    const ref = best.repsAtWeight.filter((x) => x.weight <= weight).map((x) => x.reps);
    return ref.length > 0 && reps > Math.max(...ref);
  }
  if (best.topWeight === null || weight > best.topWeight) return true;
  const ref = best.repsAtWeight.filter((x) => x.weight >= weight).map((x) => x.reps);
  return ref.length > 0 && reps > Math.max(...ref);
}

// ───────────── Statistiques générales ─────────────

export type Bucket = 'week' | 'month' | 'year';

export function bucketStart(t: number, b: Bucket): number {
  if (b === 'week') return startOfWeek(t).getTime();
  if (b === 'month') return startOfMonth(t).getTime();
  return startOfYear(t).getTime();
}

/** Nombre de séances par semaine / mois / année, sur les n dernières périodes. */
export function workoutsPerBucket(workouts: Workout[], b: Bucket, n: number, now = Date.now()): { start: number; count: number }[] {
  const starts: number[] = [];
  let cur = bucketStart(now, b);
  for (let i = 0; i < n; i++) {
    starts.unshift(cur);
    const prev =
      b === 'week' ? addDays(cur, -7) : b === 'month' ? addMonths(cur, -1) : new Date(new Date(cur).getFullYear() - 1, 0, 1);
    cur = bucketStart(prev.getTime(), b);
  }
  const counts = new Map(starts.map((s) => [s, 0]));
  for (const w of completed(workouts)) {
    const k = bucketStart(w.date, b);
    if (counts.has(k)) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return starts.map((s) => ({ start: s, count: counts.get(s) ?? 0 }));
}

export function countInRange(workouts: Workout[], from: number, to = Infinity): number {
  return completed(workouts).filter((w) => w.date >= from && w.date < to).length;
}

export interface MuscleStat {
  muscle: MuscleGroup;
  sets: number;
  volume: number; // dans l'unité demandée, exercices à charge uniquement
  workouts: number;
  lastDate: number | null;
  perWeek: number;
}

export function muscleStats(
  workouts: Workout[],
  from: number,
  unit: WeightUnit,
  exercisesById: Map<string, Exercise>,
  opts: StatOptions = {},
  now = Date.now(),
): MuscleStat[] {
  const map = new Map<MuscleGroup, { sets: number; volume: number; workouts: Set<string>; lastDate: number | null }>();
  const get = (m: MuscleGroup) => {
    let v = map.get(m);
    if (!v) map.set(m, (v = { sets: 0, volume: 0, workouts: new Set(), lastDate: null }));
    return v;
  };
  // « Dernier entraînement » : toutes périodes confondues
  const all = completed(workouts);
  for (const w of all) {
    for (const e of w.exercises) {
      if (e.skipped) continue;
      const sets = countedSets(e.sets, opts);
      if (!sets.length) continue;
      const muscle = exercisesById.get(e.exerciseId)?.primaryMuscle ?? e.primaryMuscle;
      const v = get(muscle);
      if (v.lastDate === null || w.date > v.lastDate) v.lastDate = w.date;
      if (w.date < from) continue;
      v.sets += sets.length;
      v.workouts.add(w.id);
      for (const s of sets) v.volume += convertWeight(setVolume(s, e.type), e.unit, unit);
    }
  }
  const firstDate = all.length ? Math.min(...all.map((w) => w.date)) : now;
  const spanStart = Math.max(from, firstDate);
  const weeks = Math.max(1, (now - spanStart) / (7 * 86_400_000));
  return [...map.entries()]
    .map(([muscle, v]) => ({
      muscle,
      sets: v.sets,
      volume: v.volume,
      workouts: v.workouts.size,
      lastDate: v.lastDate,
      perWeek: v.workouts.size / weeks,
    }))
    .sort((a, b) => b.sets - a.sets || (b.lastDate ?? 0) - (a.lastDate ?? 0));
}

export function topExercises(workouts: Workout[], from: number, limit = 10): { exerciseId: string; name: string; count: number }[] {
  const map = new Map<string, { name: string; count: number; last: number }>();
  for (const w of completed(workouts)) {
    if (w.date < from) continue;
    const seen = new Set<string>();
    for (const e of w.exercises) {
      if (e.skipped || seen.has(e.exerciseId) || !countedSets(e.sets).length) continue;
      seen.add(e.exerciseId);
      const v = map.get(e.exerciseId);
      if (v) {
        v.count++;
        if (w.date > v.last) {
          v.last = w.date;
          v.name = e.name;
        }
      } else map.set(e.exerciseId, { name: e.name, count: 1, last: w.date });
    }
  }
  return [...map.entries()]
    .map(([exerciseId, v]) => ({ exerciseId, name: v.name, count: v.count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/** Volume total d'une séance (dans l'unité demandée, exercices à charge uniquement). */
export function workoutVolume(w: Workout, unit: WeightUnit, opts: StatOptions = {}): number {
  let v = 0;
  for (const e of w.exercises) {
    if (e.skipped) continue;
    for (const s of countedSets(e.sets, opts)) v += convertWeight(setVolume(s, e.type), e.unit, unit);
  }
  return v;
}

export function workoutSetCount(w: Workout, opts: StatOptions = {}): number {
  return w.exercises.reduce((a, e) => a + (e.skipped ? 0 : countedSets(e.sets, opts).length), 0);
}
