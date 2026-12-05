/**
 * Accès aux données : toutes les écritures passent par ce module.
 * Chaque fonction écrit immédiatement dans IndexedDB (sauvegarde automatique).
 */
import { db } from './db';
import { EXAMPLE_PROGRAM } from './seed';
import {
  DEFAULT_SETTINGS,
  type Exercise,
  type Program,
  type Settings,
  type TemplateExercise,
  type Workout,
  type WorkoutTemplate,
} from '../models/types';
import { uid } from '../logic/ids';
import {
  collectExerciseIds,
  finalizeWorkout,
  findLastPerformance,
  newWorkoutExercise,
  templateExercisesFromWorkout,
} from '../logic/workout';

const now = () => Date.now();

// ───────────── Paramètres ─────────────

export async function getSettings(): Promise<Settings> {
  const rows = await db.settings.toArray();
  const s: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) s[r.key] = r.value;
  return s as unknown as Settings;
}

export async function setSetting<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void> {
  await db.settings.put({ key, value });
  if (key === 'theme') {
    try {
      localStorage.setItem('muscu-theme', String(value));
    } catch {
      /* stockage indisponible : sans conséquence */
    }
  }
}

// ───────────── Exercices ─────────────

export type ExerciseInput = Omit<Exercise, 'id' | 'createdAt' | 'updatedAt' | 'builtin'>;

export async function createExercise(input: ExerciseInput): Promise<string> {
  const id = uid();
  await db.exercises.add({ ...input, name: input.name.trim(), id, createdAt: now(), updatedAt: now() });
  return id;
}

export async function updateExercise(id: string, patch: Partial<ExerciseInput>): Promise<void> {
  await db.exercises.update(id, { ...patch, ...(patch.name ? { name: patch.name.trim() } : {}), updatedAt: now() });
}

export async function createVariant(parentId: string, name: string): Promise<string> {
  const parent = await db.exercises.get(parentId);
  if (!parent) throw new Error('Exercice introuvable');
  const rootId = parent.variantOf ?? parent.id;
  return createExercise({
    name,
    primaryMuscle: parent.primaryMuscle,
    secondaryMuscles: [...parent.secondaryMuscles],
    equipment: parent.equipment,
    unit: parent.unit,
    type: parent.type,
    youtubeUrl: undefined,
    variantOf: rootId,
  });
}

/** Un exercice est-il utilisé (historique ou programme) ? */
export async function exerciseUsage(id: string): Promise<{ workouts: number; templates: number }> {
  const workouts = await db.workouts.where('exerciseIds').equals(id).count();
  const templates = (await db.templates.toArray()).filter((t) => t.exercises.some((e) => e.exerciseId === id)).length;
  return { workouts, templates };
}

/** Suppression définitive (uniquement si jamais utilisé), sinon archivage. */
export async function deleteOrArchiveExercise(id: string): Promise<'deleted' | 'archived'> {
  const u = await exerciseUsage(id);
  if (u.workouts === 0 && u.templates === 0) {
    await db.transaction('rw', db.exercises, async () => {
      await db.exercises.where('variantOf').equals(id).modify({ variantOf: undefined });
      await db.exercises.delete(id);
    });
    return 'deleted';
  }
  await db.exercises.update(id, { archived: true, updatedAt: now() });
  return 'archived';
}

// ───────────── Programmes ─────────────

export async function createProgram(name: string): Promise<string> {
  const id = uid();
  const order = (await db.programs.count()) + 1;
  await db.programs.add({ id, name: name.trim() || 'Nouveau programme', archived: false, order, createdAt: now(), updatedAt: now() });
  const s = await getSettings();
  if (!s.activeProgramId) await setSetting('activeProgramId', id);
  return id;
}

export async function updateProgram(id: string, patch: Partial<Pick<Program, 'name' | 'archived'>>): Promise<void> {
  await db.programs.update(id, { ...patch, updatedAt: now() });
  if (patch.archived) {
    const s = await getSettings();
    if (s.activeProgramId === id) await setSetting('activeProgramId', null);
  }
}

export async function duplicateProgram(id: string): Promise<string> {
  const p = await db.programs.get(id);
  if (!p) throw new Error('Programme introuvable');
  const newId = uid();
  const templates = await db.templates.where('programId').equals(id).toArray();
  await db.transaction('rw', db.programs, db.templates, async () => {
    await db.programs.add({ ...p, id: newId, name: `${p.name} (copie)`, archived: false, order: (await db.programs.count()) + 1, createdAt: now(), updatedAt: now() });
    await db.templates.bulkAdd(
      templates.map((t) => ({
        ...t,
        id: uid(),
        programId: newId,
        exercises: t.exercises.map((e) => ({ ...e, id: uid() })),
        createdAt: now(),
        updatedAt: now(),
      })),
    );
  });
  return newId;
}

/** Supprime le programme et ses séances-modèles. L'historique n'est jamais touché. */
export async function deleteProgram(id: string): Promise<void> {
  await db.transaction('rw', db.programs, db.templates, db.settings, async () => {
    await db.templates.where('programId').equals(id).delete();
    await db.programs.delete(id);
    const s = await getSettings();
    if (s.activeProgramId === id) await setSetting('activeProgramId', null);
  });
}

export async function setActiveProgram(id: string | null): Promise<void> {
  await setSetting('activeProgramId', id);
}

export async function createExampleProgram(): Promise<string> {
  const id = await createProgram(EXAMPLE_PROGRAM.name);
  const existing = new Set((await db.exercises.toArray()).map((e) => e.id));
  let order = 0;
  for (const d of EXAMPLE_PROGRAM.days) {
    await db.templates.add({
      id: uid(),
      programId: id,
      name: d.name,
      order: order++,
      exercises: d.exercises
        .filter(([exId]) => existing.has(exId))
        .map(([exerciseId, sets, repsMin, repsMax]) => ({ id: uid(), exerciseId, sets, repsMin, repsMax })),
      createdAt: now(),
      updatedAt: now(),
    });
  }
  return id;
}

// ───────────── Séances-modèles ─────────────

export async function createTemplate(programId: string, name: string, exercises: TemplateExercise[] = []): Promise<string> {
  const id = uid();
  const count = await db.templates.where('programId').equals(programId).count();
  await db.templates.add({ id, programId, name: name.trim() || `Séance ${count + 1}`, order: count, exercises, createdAt: now(), updatedAt: now() });
  await db.programs.update(programId, { updatedAt: now() });
  return id;
}

export async function updateTemplate(id: string, patch: Partial<Pick<WorkoutTemplate, 'name' | 'exercises'>>): Promise<void> {
  await db.templates.update(id, { ...patch, updatedAt: now() });
}

export async function duplicateTemplate(id: string): Promise<string> {
  const t = await db.templates.get(id);
  if (!t) throw new Error('Séance introuvable');
  return createTemplate(t.programId, `${t.name} (copie)`, t.exercises.map((e) => ({ ...e, id: uid() })));
}

export async function deleteTemplate(id: string): Promise<void> {
  await db.templates.delete(id);
}

export async function reorderTemplates(ids: string[]): Promise<void> {
  await db.transaction('rw', db.templates, async () => {
    for (let i = 0; i < ids.length; i++) await db.templates.update(ids[i], { order: i });
  });
}

export async function reorderPrograms(ids: string[]): Promise<void> {
  await db.transaction('rw', db.programs, async () => {
    for (let i = 0; i < ids.length; i++) await db.programs.update(ids[i], { order: i });
  });
}

// ───────────── Séances réalisées ─────────────

export async function getActiveWorkout(): Promise<Workout | undefined> {
  return db.workouts.where('status').equals('active').first();
}

/** Toutes les séances terminées contenant cet exercice (via l'index multi-entrées). */
export async function workoutsWithExercise(exerciseId: string): Promise<Workout[]> {
  return db.workouts.where('exerciseIds').equals(exerciseId).toArray();
}

export async function lastPerformance(exerciseId: string, opts: { before?: number; excludeId?: string } = {}) {
  return findLastPerformance(await workoutsWithExercise(exerciseId), exerciseId, opts);
}

async function assertNoActive(): Promise<void> {
  if (await getActiveWorkout()) throw new Error('Une séance est déjà en cours.');
}

export async function startFromTemplate(templateId: string): Promise<string> {
  await assertNoActive();
  const t = await db.templates.get(templateId);
  if (!t) throw new Error('Séance introuvable');
  const program = await db.programs.get(t.programId);
  const exercises = [];
  for (const te of t.exercises) {
    const ex = await db.exercises.get(te.exerciseId);
    if (!ex) continue;
    const last = await lastPerformance(ex.id);
    exercises.push(newWorkoutExercise(ex, { sets: te.sets, repsMin: te.repsMin, repsMax: te.repsMax, templateExerciseId: te.id }, last));
  }
  const id = uid();
  await db.workouts.add({
    id,
    status: 'active',
    name: t.name,
    programId: t.programId,
    programName: program?.name,
    templateId: t.id,
    date: now(),
    exercises,
    exerciseIds: collectExerciseIds(exercises),
    createdAt: now(),
    updatedAt: now(),
  });
  return id;
}

export async function startFree(name = 'Entraînement libre'): Promise<string> {
  await assertNoActive();
  const id = uid();
  await db.workouts.add({ id, status: 'active', name, date: now(), exercises: [], exerciseIds: [], createdAt: now(), updatedAt: now() });
  return id;
}

/** Reproduit une ancienne séance : même structure, valeurs reprises de cette séance. */
export async function startFromWorkout(sourceId: string): Promise<string> {
  await assertNoActive();
  const src = await db.workouts.get(sourceId);
  if (!src) throw new Error('Séance introuvable');
  const exercises = [];
  for (const e of src.exercises) {
    const ex = await db.exercises.get(e.exerciseId);
    const base = ex ?? null;
    const sets = e.sets
      .filter((s) => s.done)
      .map((s) => ({ ...s, id: uid(), done: false }));
    exercises.push({
      ...e,
      id: uid(),
      // On reprend la définition actuelle de l'exercice si elle existe encore
      name: base?.name ?? e.name,
      type: base?.type ?? e.type,
      primaryMuscle: base?.primaryMuscle ?? e.primaryMuscle,
      secondaryMuscles: base?.secondaryMuscles ?? e.secondaryMuscles,
      skipped: false,
      sets,
    });
  }
  const id = uid();
  const template = src.templateId ? await db.templates.get(src.templateId) : undefined;
  await db.workouts.add({
    id,
    status: 'active',
    name: src.name,
    programId: template ? src.programId : undefined,
    programName: template ? src.programName : undefined,
    templateId: template?.id,
    date: now(),
    exercises,
    exerciseIds: collectExerciseIds(exercises),
    createdAt: now(),
    updatedAt: now(),
  });
  return id;
}

/** Enregistrement manuel d'une séance passée : créée directement comme terminée. */
export async function createManualWorkout(date: number, name: string, templateId?: string): Promise<string> {
  const id = uid();
  const t = templateId ? await db.templates.get(templateId) : undefined;
  const program = t ? await db.programs.get(t.programId) : undefined;
  const exercises = [];
  for (const te of t?.exercises ?? []) {
    const ex = await db.exercises.get(te.exerciseId);
    if (!ex) continue;
    const last = await lastPerformance(ex.id, { before: date, excludeId: id });
    exercises.push(newWorkoutExercise(ex, { sets: te.sets, repsMin: te.repsMin, repsMax: te.repsMax, templateExerciseId: te.id }, last));
  }
  await db.workouts.add({
    id,
    status: 'completed',
    name: name.trim() || t?.name || 'Séance',
    programId: t?.programId,
    programName: program?.name,
    templateId: t?.id,
    date,
    finishedAt: date,
    exercises,
    exerciseIds: collectExerciseIds(exercises),
    createdAt: now(),
    updatedAt: now(),
  });
  return id;
}

export async function saveWorkout(w: Workout): Promise<void> {
  await db.workouts.put({ ...w, exerciseIds: collectExerciseIds(w.exercises), updatedAt: now() });
}

export async function finishWorkout(w: Workout): Promise<Workout> {
  const done = finalizeWorkout(w);
  await db.workouts.put(done);
  return done;
}

export async function deleteWorkout(id: string): Promise<void> {
  await db.workouts.delete(id);
}

/** Applique la structure d'une séance réalisée à sa séance-modèle. */
export async function applyWorkoutToTemplate(w: Workout, templateId: string): Promise<void> {
  const t = await db.templates.get(templateId);
  if (!t) return;
  await updateTemplate(templateId, { exercises: templateExercisesFromWorkout(w, t.exercises) });
}

/** Enregistre une séance comme nouvelle séance-modèle dans un programme. */
export async function saveWorkoutAsTemplate(w: Workout, programId: string, name: string): Promise<string> {
  const exercises = templateExercisesFromWorkout({ ...w, exercises: w.exercises.filter((e) => !e.skipped) }).map((t) => ({ ...t, id: uid() }));
  return createTemplate(programId, name, exercises);
}

// ───────────── Réinitialisation ─────────────

export async function resetAll(): Promise<void> {
  await db.delete();
  try {
    localStorage.removeItem('muscu-theme');
  } catch {
    /* ignore */
  }
}
