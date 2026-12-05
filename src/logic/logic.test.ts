import { describe, expect, it } from 'vitest';
import type { Exercise, Workout, WorkoutExercise, WorkoutSet } from '../models/types';
import {
  buildPrefilledSets,
  describeTemplateChanges,
  finalizeWorkout,
  findLastPerformance,
  newWorkoutExercise,
  previousForSet,
  templateExercisesFromWorkout,
} from './workout';
import { computeExerciseStats, exerciseSessions, isRecordSet, muscleStats, priorBest, workoutVolume, workoutsPerBucket } from './stats';
import { convertForEntry, parseNum } from './units';

const ex = (o: Partial<Exercise> = {}): Exercise => ({
  id: 'bench',
  name: 'Développé couché',
  primaryMuscle: 'pectoraux',
  secondaryMuscles: [],
  equipment: 'barre',
  unit: 'lb',
  type: 'free',
  createdAt: 0,
  updatedAt: 0,
  ...o,
});

let n = 0;
const set = (weight: number | null, reps: number | null, done = true, warmup = false): WorkoutSet => ({ id: `s${n++}`, weight, reps, done, warmup });

const we = (sets: WorkoutSet[], o: Partial<WorkoutExercise> = {}): WorkoutExercise => ({
  id: `we${n++}`,
  exerciseId: 'bench',
  name: 'Développé couché',
  unit: 'lb',
  type: 'free',
  primaryMuscle: 'pectoraux',
  secondaryMuscles: [],
  targetSets: 3,
  repsMin: 8,
  repsMax: 12,
  skipped: false,
  sets,
  ...o,
});

const workout = (date: number, exercises: WorkoutExercise[], o: Partial<Workout> = {}): Workout => ({
  id: `w${n++}`,
  status: 'completed',
  name: 'Jour 1',
  date,
  exercises,
  exerciseIds: [...new Set(exercises.map((e) => e.exerciseId))],
  createdAt: date,
  updatedAt: date,
  ...o,
});

const DAY = 86_400_000;

describe('préremplissage', () => {
  const w1 = workout(1 * DAY, [we([set(45, 10, true, true), set(135, 12), set(145, 10), set(155, 8)])]);
  const w2 = workout(5 * DAY, [we([set(135, 12), set(145, 11), set(155, 9), set(155, 7, false)])], { programId: 'autre' });

  it('prend la dernière réalisation, quel que soit le programme', () => {
    const last = findLastPerformance([w1, w2], 'bench')!;
    expect(last.workoutId).toBe(w2.id);
    expect(last.working.map((s) => s.reps)).toEqual([12, 11, 9]); // la série non validée est ignorée
  });

  it('respecte une date limite (édition d’une ancienne séance)', () => {
    expect(findLastPerformance([w1, w2], 'bench', { before: 3 * DAY })!.workoutId).toBe(w1.id);
    expect(findLastPerformance([w1, w2], 'bench', { before: 1 * DAY })).toBeNull();
  });

  it('reproduire la dernière séance = aucune saisie, séries non validées', () => {
    const last = findLastPerformance([w1], 'bench');
    const e = newWorkoutExercise(ex(), { sets: 3, repsMin: 8, repsMax: 12 }, last);
    expect(e.sets.map((s) => [s.weight, s.reps, s.warmup, s.done])).toEqual([
      [45, 10, true, false],
      [135, 12, false, false],
      [145, 10, false, false],
      [155, 8, false, false],
    ]);
    expect(previousForSet(e, 2, last)).toMatchObject({ weight: 145, reps: 10 });
    expect(previousForSet(e, 0, last)).toMatchObject({ weight: 45, reps: 10 });
  });

  it('série supplémentaire = copie de la dernière ; aucun historique = vide', () => {
    const last = findLastPerformance([w1], 'bench');
    const sets = buildPrefilledSets(5, last, 'lb').filter((s) => !s.warmup);
    expect(sets.map((s) => s.weight)).toEqual([135, 145, 155, 155, 155]);
    const none = buildPrefilledSets(3, null, 'lb');
    expect(none.every((s) => s.weight === null && s.reps === null && !s.done)).toBe(true);
  });

  it('convertit kg ↔ lb au préremplissage', () => {
    const wk = workout(1 * DAY, [we([set(100, 5)], { unit: 'kg' })]);
    const e = newWorkoutExercise(ex({ unit: 'lb' }), { sets: 1, repsMin: 5, repsMax: 5 }, findLastPerformance([wk], 'bench'));
    expect(e.sets[0].weight).toBe(220.5);
    expect(convertForEntry(225, 'lb', 'kg')).toBe(102);
  });
});

describe('fin de séance et programme', () => {
  it('ne conserve que les séries validées', () => {
    const w = workout(0, [we([set(100, 10), set(100, null, false)]), we([set(50, 10, false)], { exerciseId: 'curl' }), we([set(1, 1)], { exerciseId: 'x', skipped: true })], { status: 'active' });
    const f = finalizeWorkout(w);
    expect(f.status).toBe('completed');
    expect(f.exercises).toHaveLength(1);
    expect(f.exercises[0].sets).toHaveLength(1);
    expect(f.exerciseIds).toEqual(['bench']);
  });

  it('détecte les changements de structure à proposer au programme', () => {
    const tpl = [
      { id: 't1', exerciseId: 'bench', sets: 3, repsMin: 8, repsMax: 12 },
      { id: 't2', exerciseId: 'fly', sets: 3, repsMin: 10, repsMax: 15 },
    ];
    const w = workout(0, [
      we([set(1, 1), set(1, 1), set(1, 1), set(1, 1)], { templateExerciseId: 't1' }),
      we([set(1, 1)], { exerciseId: 'fly', templateExerciseId: 't2', skipped: true, repsMin: 10, repsMax: 15 }),
    ]);
    const proposal = templateExercisesFromWorkout(w, tpl);
    expect(proposal.map((p) => [p.id, p.sets])).toEqual([
      ['t1', 4],
      ['t2', 3], // un exercice ignoré garde sa structure
    ]);
    const names = new Map([['bench', 'Développé couché']]);
    expect(describeTemplateChanges(tpl, proposal, names)).toEqual(['Développé couché : 3 → 4 séries']);
    expect(describeTemplateChanges(tpl, tpl, names)).toEqual([]);
  });
});

describe('statistiques', () => {
  const w1 = workout(1 * DAY, [we([set(135, 12), set(155, 8), set(45, 15, true, true)])]);
  const w2 = workout(8 * DAY, [we([set(155, 10), set(160, 6)])]);

  it('records : charge max, rép. max par charge, échauffements exclus', () => {
    const st = computeExerciseStats(exerciseSessions([w1, w2], 'bench', 'lb'), 'free');
    expect(st.count).toBe(2);
    expect(st.topWeight).toBe(160);
    expect(st.maxReps).toBe(12);
    expect(st.repsAtWeight.find((r) => r.weight === 155)?.reps).toBe(10);
    expect(st.totalVolume).toBe(135 * 12 + 155 * 8 + 155 * 10 + 160 * 6);
  });

  it('signale un record seulement s’il existe un historique', () => {
    const best = priorBest(exerciseSessions([w1], 'bench', 'lb'), 'free');
    expect(isRecordSet(160, 3, 'free', best)).toBe(true); // charge jamais soulevée
    expect(isRecordSet(155, 9, 'free', best)).toBe(true); // plus de reps à 155
    expect(isRecordSet(155, 8, 'free', best)).toBe(false);
    expect(isRecordSet(135, 12, 'free', best)).toBe(false);
    expect(isRecordSet(200, 1, 'free', priorBest([], 'free'))).toBe(false);
  });

  it('assisté : moins d’assistance = mieux, pas de volume', () => {
    const a = (d: number, w: number, r: number) => workout(d, [we([set(w, r)], { exerciseId: 'ap', type: 'assisted' })]);
    const sessions = exerciseSessions([a(1, 50, 8), a(2, 40, 6)], 'ap', 'lb');
    const st = computeExerciseStats(sessions, 'assisted');
    expect(st.topWeight).toBe(40);
    expect(st.totalVolume).toBe(0);
    expect(isRecordSet(35, 5, 'assisted', priorBest(sessions, 'assisted'))).toBe(true);
    expect(isRecordSet(45, 5, 'assisted', priorBest(sessions, 'assisted'))).toBe(false);
  });

  it('poids du corps : exclu du volume, compte en séries', () => {
    const w = workout(Date.now(), [we([set(null, 12), set(null, 10)], { exerciseId: 'pu', type: 'bodyweight', primaryMuscle: 'dos' })]);
    expect(workoutVolume(w, 'lb')).toBe(0);
    const m = muscleStats([w], 0, 'lb', new Map());
    expect(m[0]).toMatchObject({ muscle: 'dos', sets: 2, volume: 0, workouts: 1 });
  });

  it('volume converti dans l’unité demandée', () => {
    const w = workout(0, [we([set(100, 1)], { unit: 'kg' })]);
    expect(workoutVolume(w, 'lb')).toBeCloseTo(220.46, 1);
  });

  it('sans historique : aucune erreur, valeurs nulles', () => {
    const st = computeExerciseStats([], 'free');
    expect(st).toMatchObject({ count: 0, topWeight: null, maxReps: 0, totalVolume: 0, lastDate: null });
    expect(muscleStats([], 0, 'lb', new Map())).toEqual([]);
    expect(workoutsPerBucket([], 'week', 4).every((b) => b.count === 0)).toBe(true);
  });
});

describe('saisie', () => {
  it('accepte la virgule', () => {
    expect(parseNum('102,5')).toBe(102.5);
    expect(parseNum('')).toBeNull();
    expect(parseNum('abc')).toBeNull();
  });
});
