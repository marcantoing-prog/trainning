/**
 * Sauvegarde complète en JSON, validation et importation.
 * L'importation REMPLACE toutes les données, uniquement après validation complète.
 */
import { db, DATA_SCHEMA_VERSION } from '../data/db';
import type { Exercise, KeyValue, Program, Workout, WorkoutTemplate } from '../models/types';
import { MUSCLES, EQUIPMENTS, TYPES } from '../models/labels';
import { setSetting } from '../data/repo';
import { englishNameFor } from '../data/seed';

export const BACKUP_FORMAT = 'muscu-backup';

export interface BackupData {
  exercises: Exercise[];
  programs: Program[];
  templates: WorkoutTemplate[];
  workouts: Workout[];
  settings: KeyValue[];
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  data: BackupData;
}

export async function buildBackup(appVersion: string): Promise<BackupFile> {
  return db.transaction('r', [db.exercises, db.programs, db.templates, db.workouts, db.settings], async () => ({
    format: BACKUP_FORMAT,
    schemaVersion: DATA_SCHEMA_VERSION,
    appVersion,
    exportedAt: new Date().toISOString(),
    data: {
      exercises: await db.exercises.toArray(),
      programs: await db.programs.toArray(),
      templates: await db.templates.toArray(),
      workouts: await db.workouts.toArray(),
      // Les réglages propres à l'appareil (dernière exportation) ne sont pas exportés
      settings: (await db.settings.toArray()).filter((s) => s.key !== 'lastExportAt'),
    },
  }));
}

// ───────────── Validation ─────────────

export class BackupError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isNumOrNull = (v: unknown) => v === null || isNum(v);
const isUnit = (v: unknown) => v === 'lb' || v === 'kg';

function check(cond: boolean, msg: string): asserts cond {
  if (!cond) throw new BackupError(msg);
}

function validateExercise(e: unknown, i: number): void {
  const p = `Exercice n°${i + 1}`;
  check(isObj(e), `${p} : format invalide`);
  check(isStr(e.id) && e.id.length > 0, `${p} : identifiant manquant`);
  check(isStr(e.name), `${p} : nom manquant`);
  check(MUSCLES.includes(e.primaryMuscle as never), `${p} : groupe musculaire inconnu`);
  check(Array.isArray(e.secondaryMuscles), `${p} : muscles secondaires invalides`);
  check(EQUIPMENTS.includes(e.equipment as never), `${p} : équipement inconnu`);
  check(TYPES.includes(e.type as never), `${p} : type inconnu`);
  check(isUnit(e.unit), `${p} : unité invalide`);
  check(e.youtubeUrl === undefined || e.youtubeUrl === null || isStr(e.youtubeUrl), `${p} : lien vidéo invalide`);
}

function validateProgram(p: unknown, i: number): void {
  check(isObj(p) && isStr(p.id) && isStr(p.name), `Programme n°${i + 1} invalide`);
}

function validateTemplate(t: unknown, i: number): void {
  const p = `Séance-modèle n°${i + 1}`;
  check(isObj(t) && isStr(t.id) && isStr(t.programId) && isStr(t.name), `${p} invalide`);
  check(Array.isArray(t.exercises), `${p} : exercices invalides`);
  for (const e of t.exercises as unknown[]) {
    check(isObj(e) && isStr(e.exerciseId) && isNum(e.sets) && isNum(e.repsMin) && isNum(e.repsMax), `${p} : ligne d'exercice invalide`);
  }
}

function validateWorkout(w: unknown, i: number): void {
  const p = `Séance n°${i + 1}`;
  check(isObj(w) && isStr(w.id) && isStr(w.name), `${p} invalide`);
  check(w.status === 'active' || w.status === 'completed', `${p} : statut invalide`);
  check(isNum(w.date), `${p} : date invalide`);
  check(Array.isArray(w.exercises), `${p} : exercices invalides`);
  for (const e of w.exercises as unknown[]) {
    check(isObj(e) && isStr(e.exerciseId) && isStr(e.name) && isUnit(e.unit) && TYPES.includes(e.type as never), `${p} : exercice invalide`);
    check(Array.isArray(e.sets), `${p} : séries invalides`);
    for (const s of e.sets as unknown[]) {
      check(isObj(s) && isNumOrNull(s.weight) && isNumOrNull(s.reps) && typeof s.done === 'boolean' && typeof s.warmup === 'boolean', `${p} : série invalide`);
    }
  }
}

/** Mise à niveau des sauvegardes produites par d'anciennes versions. */
export function migrateBackup(file: BackupFile): BackupFile {
  let f = file;
  if (f.schemaVersion < 2) {
    // v1 → v2 : noms des exercices de base en anglais (voir data/db.ts)
    const parentOf = new Map(f.data.exercises.map((e) => [e.id, e.variantOf]));
    f = {
      ...f,
      schemaVersion: 2,
      data: {
        ...f.data,
        exercises: f.data.exercises.map((e) => ({ ...e, name: englishNameFor(e.id, e.name, e.variantOf) ?? e.name })),
        workouts: f.data.workouts.map((w) => ({
          ...w,
          exercises: w.exercises.map((x) => ({ ...x, name: englishNameFor(x.exerciseId, x.name, parentOf.get(x.exerciseId)) ?? x.name })),
        })),
      },
    };
  }
  // if (f.schemaVersion < 3) { ... }
  return f;
}

export interface ImportPreview {
  file: BackupFile;
  counts: { exercises: number; programs: number; templates: number; workouts: number };
  exportedAt: string;
}

/** Analyse et valide un fichier SANS rien modifier. Lève BackupError si invalide. */
export function parseBackup(text: string): ImportPreview {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('Le fichier n’est pas un JSON valide.');
  }
  check(isObj(raw) && raw.format === BACKUP_FORMAT, 'Ce fichier n’est pas une sauvegarde de cette application.');
  check(isNum(raw.schemaVersion), 'Version de sauvegarde manquante.');
  check(
    (raw.schemaVersion as number) <= DATA_SCHEMA_VERSION,
    'Cette sauvegarde provient d’une version plus récente de l’application. Mettez l’application à jour avant d’importer.',
  );
  check(isObj(raw.data), 'Données manquantes.');
  const d = raw.data;
  for (const k of ['exercises', 'programs', 'templates', 'workouts', 'settings']) {
    check(Array.isArray(d[k]), `Section « ${k} » manquante ou invalide.`);
  }
  (d.exercises as unknown[]).forEach(validateExercise);
  (d.programs as unknown[]).forEach(validateProgram);
  (d.templates as unknown[]).forEach(validateTemplate);
  (d.workouts as unknown[]).forEach(validateWorkout);
  (d.settings as unknown[]).forEach((s, i) => check(isObj(s) && isStr(s.key), `Paramètre n°${i + 1} invalide`));

  const ids = new Set((d.exercises as Exercise[]).map((e) => e.id));
  check(ids.size === (d.exercises as unknown[]).length, 'Identifiants d’exercices en double.');
  check(
    (d.workouts as Workout[]).filter((w) => w.status === 'active').length <= 1,
    'La sauvegarde contient plusieurs séances en cours.',
  );

  const file = migrateBackup(raw as unknown as BackupFile);
  return {
    file,
    exportedAt: file.exportedAt,
    counts: {
      exercises: file.data.exercises.length,
      programs: file.data.programs.length,
      templates: file.data.templates.length,
      workouts: file.data.workouts.filter((w) => w.status === 'completed').length,
    },
  };
}

/** Remplace toutes les données, dans une seule transaction (tout ou rien). */
export async function applyBackup(file: BackupFile): Promise<void> {
  const d = file.data;
  const workouts = d.workouts.map((w) => ({
    ...w,
    exerciseIds: [...new Set(w.exercises.map((e) => e.exerciseId))],
    createdAt: w.createdAt ?? w.date,
    updatedAt: w.updatedAt ?? w.date,
  }));
  await db.transaction('rw', [db.exercises, db.programs, db.templates, db.workouts, db.settings], async () => {
    const lastExport = await db.settings.get('lastExportAt');
    await Promise.all([db.exercises.clear(), db.programs.clear(), db.templates.clear(), db.workouts.clear(), db.settings.clear()]);
    await db.exercises.bulkAdd(d.exercises.map((e) => ({ ...e, secondaryMuscles: e.secondaryMuscles ?? [] })));
    await db.programs.bulkAdd(d.programs);
    await db.templates.bulkAdd(d.templates);
    await db.workouts.bulkAdd(workouts);
    await db.settings.bulkAdd(d.settings.filter((s) => s.key !== 'lastExportAt'));
    if (lastExport) await db.settings.put(lastExport);
  });
  const theme = d.settings.find((s) => s.key === 'theme')?.value;
  if (theme === 'auto' || theme === 'light' || theme === 'dark') await setSetting('theme', theme);
}
