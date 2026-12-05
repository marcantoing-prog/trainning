/**
 * Logique métier des séances (fonctions pures, testées dans workout.test.ts).
 */
import type {
  Exercise,
  TemplateExercise,
  WeightUnit,
  Workout,
  WorkoutExercise,
  WorkoutSet,
} from '../models/types';
import { uid } from './ids';
import { convertForEntry } from './units';

export interface LastPerformance {
  workoutId: string;
  date: number;
  unit: WeightUnit;
  warmups: WorkoutSet[];
  working: WorkoutSet[];
}

/**
 * Dernière réalisation d'un exercice, quel que soit le programme.
 * `before` : ne considérer que les séances antérieures (édition d'une ancienne séance).
 */
export function findLastPerformance(
  workouts: Workout[],
  exerciseId: string,
  opts: { before?: number; excludeId?: string } = {},
): LastPerformance | null {
  let best: Workout | null = null;
  for (const w of workouts) {
    if (w.status !== 'completed' || w.id === opts.excludeId) continue;
    if (opts.before !== undefined && w.date >= opts.before) continue;
    const has = w.exercises.some((e) => e.exerciseId === exerciseId && !e.skipped && e.sets.some((s) => s.done));
    if (has && (!best || w.date > best.date)) best = w;
  }
  if (!best) return null;
  const entries = best.exercises.filter((e) => e.exerciseId === exerciseId && !e.skipped);
  const done = entries.flatMap((e) => e.sets.filter((s) => s.done).map((s) => ({ s, unit: e.unit })));
  const unit = entries[0].unit;
  const norm = (x: { s: WorkoutSet; unit: WeightUnit }): WorkoutSet => ({
    ...x.s,
    weight: x.s.weight === null ? null : convertForEntry(x.s.weight, x.unit, unit),
  });
  return {
    workoutId: best.id,
    date: best.date,
    unit,
    warmups: done.filter((x) => x.s.warmup).map(norm),
    working: done.filter((x) => !x.s.warmup).map(norm),
  };
}

function cloneSet(src: WorkoutSet | undefined, warmup: boolean, fromUnit: WeightUnit, toUnit: WeightUnit): WorkoutSet {
  return {
    id: uid(),
    weight: src?.weight == null ? null : convertForEntry(src.weight, fromUnit, toUnit),
    reps: src?.reps ?? null,
    done: false, // prérempli, mais jamais considéré comme réalisé avant validation
    warmup,
  };
}

/**
 * Séries préremplies à partir de la dernière réalisation :
 * mêmes échauffements, puis `targetSets` séries de travail.
 */
export function buildPrefilledSets(targetSets: number, last: LastPerformance | null, unit: WeightUnit): WorkoutSet[] {
  const fromUnit = last?.unit ?? unit;
  const warm = (last?.warmups ?? []).map((s) => cloneSet(s, true, fromUnit, unit));
  const work: WorkoutSet[] = [];
  const n = Math.max(1, targetSets);
  for (let i = 0; i < n; i++) {
    const src = last?.working[i] ?? last?.working[last.working.length - 1];
    work.push(cloneSet(src, false, fromUnit, unit));
  }
  return [...warm, ...work];
}

export function newWorkoutExercise(
  ex: Exercise,
  target: { sets: number; repsMin: number; repsMax: number; templateExerciseId?: string },
  last: LastPerformance | null,
): WorkoutExercise {
  return {
    id: uid(),
    exerciseId: ex.id,
    name: ex.name,
    unit: ex.unit,
    type: ex.type,
    primaryMuscle: ex.primaryMuscle,
    secondaryMuscles: [...ex.secondaryMuscles],
    targetSets: target.sets,
    repsMin: target.repsMin,
    repsMax: target.repsMax,
    templateExerciseId: target.templateExerciseId,
    skipped: false,
    sets: buildPrefilledSets(target.sets, last, ex.unit),
  };
}

/** Remplace l'exercice d'une ligne en conservant les cibles. */
export function replaceExercise(we: WorkoutExercise, ex: Exercise, last: LastPerformance | null): WorkoutExercise {
  const working = we.sets.filter((s) => !s.warmup).length || we.targetSets;
  return {
    ...newWorkoutExercise(ex, { sets: working, repsMin: we.repsMin, repsMax: we.repsMax, templateExerciseId: we.templateExerciseId }, last),
    id: we.id,
  };
}

/** Valeur « dernière séance » correspondant à une série (échauffements et travail indexés séparément). */
export function previousForSet(we: WorkoutExercise, setIndex: number, last: LastPerformance | null): WorkoutSet | null {
  if (!last) return null;
  const set = we.sets[setIndex];
  if (!set) return null;
  const list = set.warmup ? last.warmups : last.working;
  const idx = we.sets.slice(0, setIndex).filter((s) => s.warmup === set.warmup).length;
  const src = list[idx];
  if (!src) return null;
  return { ...src, weight: src.weight === null ? null : convertForEntry(src.weight, last.unit, we.unit) };
}

/** Nouvelle série ajoutée en cours de séance : copie de la précédente du même genre. */
export function makeExtraSet(we: WorkoutExercise, warmup: boolean): WorkoutSet {
  const same = we.sets.filter((s) => s.warmup === warmup);
  const ref = same[same.length - 1] ?? (warmup ? undefined : we.sets[we.sets.length - 1]);
  return { id: uid(), weight: ref?.weight ?? null, reps: ref?.reps ?? null, done: false, warmup };
}

/** Insère une série d'échauffement après les échauffements existants. */
export function insertWarmup(we: WorkoutExercise): WorkoutExercise {
  const lastWarm = we.sets.reduce((acc, s, i) => (s.warmup ? i : acc), -1);
  const firstWork = we.sets.find((s) => !s.warmup);
  const weight = firstWork?.weight != null ? Math.round(firstWork.weight * 0.5) : null;
  const set: WorkoutSet = { id: uid(), weight, reps: null, done: false, warmup: true };
  const sets = [...we.sets];
  sets.splice(lastWarm + 1, 0, set);
  return { ...we, sets };
}

export function collectExerciseIds(exercises: WorkoutExercise[]): string[] {
  return [...new Set(exercises.map((e) => e.exerciseId))];
}

/**
 * Fin de séance : ne conserve que les séries validées ; les exercices sans
 * aucune série validée sont retirés de l'historique.
 */
export function finalizeWorkout(w: Workout, now = Date.now()): Workout {
  const exercises = w.exercises
    .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
    .filter((e) => !e.skipped && e.sets.length > 0);
  return {
    ...w,
    status: 'completed',
    finishedAt: w.finishedAt ?? now,
    exercises,
    exerciseIds: collectExerciseIds(exercises),
    updatedAt: now,
  };
}

/** Structure de séance-modèle déduite d'une séance (pour « enregistrer dans le programme »). */
export function templateExercisesFromWorkout(w: Workout, previous: TemplateExercise[] = []): TemplateExercise[] {
  const prevById = new Map(previous.map((t) => [t.id, t]));
  return w.exercises.map((e) => {
    const prev = e.templateExerciseId ? prevById.get(e.templateExerciseId) : undefined;
    const working = e.sets.filter((s) => !s.warmup).length;
    return {
      id: prev?.id ?? uid(),
      exerciseId: e.exerciseId,
      // Un exercice ignoré conserve sa structure prévue
      sets: e.skipped ? prev?.sets ?? e.targetSets : Math.max(1, working),
      repsMin: e.repsMin,
      repsMax: e.repsMax,
    };
  });
}

function sig(list: TemplateExercise[]): string {
  return JSON.stringify(list.map((t) => [t.exerciseId, t.sets, t.repsMin, t.repsMax]));
}

/** Décrit les différences entre la séance réalisée et le modèle (vide si identiques). */
export function describeTemplateChanges(template: TemplateExercise[], proposal: TemplateExercise[], names: Map<string, string>): string[] {
  if (sig(template) === sig(proposal)) return [];
  const out: string[] = [];
  const name = (id: string) => names.get(id) ?? 'Exercice';
  const tIds = template.map((t) => t.exerciseId);
  const pIds = proposal.map((t) => t.exerciseId);
  for (const p of proposal) if (!tIds.includes(p.exerciseId)) out.push(`Ajout : ${name(p.exerciseId)}`);
  for (const t of template) if (!pIds.includes(t.exerciseId)) out.push(`Retrait : ${name(t.exerciseId)}`);
  for (const p of proposal) {
    const t = template.find((x) => x.exerciseId === p.exerciseId);
    if (t && t.sets !== p.sets) out.push(`${name(p.exerciseId)} : ${t.sets} → ${p.sets} séries`);
  }
  const common = pIds.filter((id) => tIds.includes(id));
  const commonT = tIds.filter((id) => pIds.includes(id));
  if (JSON.stringify(common) !== JSON.stringify(commonT)) out.push('Ordre des exercices modifié');
  if (!out.length) out.push('Structure modifiée');
  return out;
}

export function repsLabel(min: number, max: number): string {
  return min === max ? `${min}` : `${min}–${max}`;
}
