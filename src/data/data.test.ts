import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import {
  applyWorkoutToTemplate,
  createExampleProgram,
  finishWorkout,
  getActiveWorkout,
  startFromTemplate,
  updateExercise,
  updateTemplate,
} from './repo';
import { applyBackup, buildBackup, parseBackup, BackupError } from '../services/backup';
import { workoutsToCsv } from '../services/csv';

beforeEach(async () => {
  db.close();
  await db.delete();
  await db.open();
});

async function doWorkout(templateId: string, bump = 0) {
  await startFromTemplate(templateId);
  const w = (await getActiveWorkout())!;
  for (const e of w.exercises) for (const s of e.sets) Object.assign(s, { weight: (s.weight ?? 100) + bump, reps: s.reps ?? 10, done: true });
  return finishWorkout(w);
}

describe('base de données', () => {
  it('bibliothèque initiale créée, sans historique ni programme', async () => {
    expect(await db.exercises.count()).toBeGreaterThan(60);
    expect(await db.workouts.count()).toBe(0);
    expect(await db.programs.count()).toBe(0);
  });

  it('modifier le programme ou renommer un exercice ne touche pas l’historique', async () => {
    const pid = await createExampleProgram();
    const [t] = await db.templates.where('programId').equals(pid).sortBy('order');
    const done = await doWorkout(t.id);
    const before = JSON.stringify(done.exercises);

    await updateTemplate(t.id, { exercises: t.exercises.slice(0, 1), name: 'Autre nom' });
    await updateExercise('bi-bench-press', { name: 'Bench' });

    const after = (await db.workouts.get(done.id))!;
    expect(JSON.stringify(after.exercises)).toBe(before);
    expect(after.name).toBe(t.name);
    expect(after.exercises[0].name).toBe('Bench Press');
  });

  it('prérempli depuis la dernière séance, puis mise à jour du programme sur demande', async () => {
    const pid = await createExampleProgram();
    const [t] = await db.templates.where('programId').equals(pid).sortBy('order');
    await doWorkout(t.id, 35); // 135 lb
    await startFromTemplate(t.id);
    const w = (await getActiveWorkout())!;
    expect(w.exercises[0].sets.every((s) => s.weight === 135 && s.reps === 10 && !s.done)).toBe(true);

    // une série en plus sur le premier exercice -> proposé au programme
    w.exercises[0].sets.push({ ...w.exercises[0].sets[0], id: 'extra' });
    await applyWorkoutToTemplate(w, t.id);
    expect((await db.templates.get(t.id))!.exercises[0].sets).toBe(4);
  });

  it('une seule séance en cours à la fois', async () => {
    const pid = await createExampleProgram();
    const [t] = await db.templates.where('programId').equals(pid).sortBy('order');
    await startFromTemplate(t.id);
    await expect(startFromTemplate(t.id)).rejects.toThrow();
  });
});

describe('sauvegarde', () => {
  it('export → validation → import restitue exactement les données', async () => {
    const pid = await createExampleProgram();
    const [t] = await db.templates.where('programId').equals(pid).sortBy('order');
    await doWorkout(t.id);
    const backup = await buildBackup('test');
    const text = JSON.stringify(backup);

    const preview = parseBackup(text);
    expect(preview.counts.workouts).toBe(1);

    await db.workouts.clear();
    await db.programs.clear();
    await applyBackup(preview.file);
    expect(await db.workouts.count()).toBe(1);
    expect(await db.programs.count()).toBe(1);
    expect(await db.templates.count()).toBe(4);
    // l'index multi-entrées fonctionne après import
    expect(await db.workouts.where('exerciseIds').equals(t.exercises[0].exerciseId).count()).toBe(1);
  });

  it('refuse un fichier invalide sans rien modifier', async () => {
    const count = await db.exercises.count();
    expect(() => parseBackup('pas du json')).toThrow(BackupError);
    expect(() => parseBackup(JSON.stringify({ format: 'autre' }))).toThrow(BackupError);
    const bad = await buildBackup('t');
    (bad.data.workouts as unknown[]).push({ id: 'x', name: 'y', status: 'completed', date: 'hier', exercises: [] });
    expect(() => parseBackup(JSON.stringify(bad))).toThrow(/Séance n°1/);
    const future = { ...(await buildBackup('t')), schemaVersion: 999 };
    expect(() => parseBackup(JSON.stringify(future))).toThrow(/plus récente/);
    expect(await db.exercises.count()).toBe(count);
  });

  it('CSV : une ligne par série, format Excel français', async () => {
    const pid = await createExampleProgram();
    const [t] = await db.templates.where('programId').equals(pid).sortBy('order');
    await doWorkout(t.id, 2.5);
    const csv = workoutsToCsv(await db.workouts.toArray());
    const lines = csv.trim().split('\r\n');
    expect(csv.startsWith('﻿')).toBe(true);
    expect(lines[0]).toContain('Date;Heure;Séance');
    const sets = t.exercises.reduce((a, e) => a + e.sets, 0);
    expect(lines.length - 1).toBe(sets);
    expect(lines[1]).toContain('102,5');
  });
});

describe('version 1.1 : noms anglais', () => {
  it('migre une base 1.0 existante sans perte (bibliothèque, variantes, programmes, historique)', async () => {
    const { default: Dexie } = await import('dexie');
    const { MuscuDB } = await import('./db');
    const name = 'muscu-migration-test';
    await Dexie.delete(name);

    // Base créée par la version 1.0 (noms français)
    const old = new Dexie(name);
    old.version(1).stores({
      exercises: 'id, name, primaryMuscle, equipment, variantOf',
      programs: 'id, archived, order',
      templates: 'id, programId, order',
      workouts: 'id, status, date, programId, templateId, *exerciseIds',
      settings: 'key',
    });
    const base = { primaryMuscle: 'pectoraux', secondaryMuscles: [], equipment: 'barre', unit: 'lb', type: 'free', createdAt: 0, updatedAt: 0 };
    await old.table('exercises').bulkAdd([
      { ...base, id: 'bi-bench-press', name: 'Développé couché', builtin: true },
      { ...base, id: 'bi-squat', name: 'Mon squat perso', builtin: true }, // renommé par l'utilisateur : inchangé
      { ...base, id: 'v1', name: 'Développé couché — machine Hammer', variantOf: 'bi-bench-press' },
      { ...base, id: 'c1', name: 'Exercice maison' },
    ]);
    await old.table('templates').add({ id: 't', programId: 'p', name: 'Jour 1', order: 0, exercises: [{ id: 'l', exerciseId: 'bi-bench-press', sets: 3, repsMin: 8, repsMax: 12 }], createdAt: 0, updatedAt: 0 });
    const sets = [{ id: 's', weight: 135, reps: 10, done: true, warmup: false }];
    await old.table('workouts').add({
      id: 'w', status: 'completed', name: 'Jour 1', date: 1, exerciseIds: ['bi-bench-press', 'v1'], createdAt: 1, updatedAt: 1,
      exercises: [
        { id: 'a', exerciseId: 'bi-bench-press', name: 'Développé couché', unit: 'lb', type: 'free', primaryMuscle: 'pectoraux', secondaryMuscles: [], targetSets: 3, repsMin: 8, repsMax: 12, skipped: false, sets },
        { id: 'b', exerciseId: 'v1', name: 'Développé couché — machine Hammer', unit: 'lb', type: 'machine', primaryMuscle: 'pectoraux', secondaryMuscles: [], targetSets: 3, repsMin: 8, repsMax: 12, skipped: false, sets },
      ],
    });
    old.close();

    const next = new MuscuDB(name);
    await next.open();
    const names = Object.fromEntries((await next.exercises.toArray()).map((e) => [e.id, e.name]));
    expect(names).toEqual({ 'bi-bench-press': 'Bench Press', 'bi-squat': 'Mon squat perso', v1: 'Bench Press — machine Hammer', c1: 'Exercice maison' });
    const w = (await next.workouts.get('w'))!;
    expect(w.exercises.map((e) => e.name)).toEqual(['Bench Press', 'Bench Press — machine Hammer']);
    expect(w.exercises[0].sets).toEqual(sets);
    expect((await next.templates.get('t'))!.exercises[0].exerciseId).toBe('bi-bench-press');
    expect(await next.workouts.where('exerciseIds').equals('bi-bench-press').count()).toBe(1);
    next.close();
    await Dexie.delete(name);
  });

  it('une sauvegarde 1.0 importée est traduite', async () => {
    const backup = await buildBackup('t');
    backup.schemaVersion = 1;
    const ex = backup.data.exercises.find((e) => e.id === 'bi-deadlift')!;
    ex.name = 'Soulevé de terre';
    backup.data.workouts.push({
      id: 'w', status: 'completed', name: 'Dos', date: 1, exerciseIds: ['bi-deadlift'], createdAt: 1, updatedAt: 1,
      exercises: [{ id: 'a', exerciseId: 'bi-deadlift', name: 'Soulevé de terre', unit: 'lb', type: 'free', primaryMuscle: 'dos', secondaryMuscles: [], targetSets: 1, repsMin: 5, repsMax: 5, skipped: false, sets: [] }],
    });
    const { file } = parseBackup(JSON.stringify(backup));
    expect(file.schemaVersion).toBe(2);
    expect(file.data.exercises.find((e) => e.id === 'bi-deadlift')!.name).toBe('Deadlift');
    expect(file.data.workouts[0].exercises[0].name).toBe('Deadlift');
  });

  it('nouvelle installation : bibliothèque directement en anglais', async () => {
    expect((await db.exercises.get('bi-bulgarian-split-squat'))!.name).toBe('Bulgarian Split Squat');
    expect((await db.exercises.get('bi-deadlift'))!.name).toBe('Deadlift');
  });
});

describe('fin de séance', () => {
  it('termine immédiatement une séance incomplète, sans toucher au programme', async () => {
    const { finishSummary, formatDuration } = await import('../features/workout/FinishSheet');
    const pid = await createExampleProgram();
    const [t] = await db.templates.where('programId').equals(pid).sortBy('order');
    const before = JSON.stringify((await db.templates.get(t.id))!.exercises);
    await startFromTemplate(t.id);
    const w = (await getActiveWorkout())!;
    Object.assign(w.exercises[0].sets[0], { weight: 100, reps: 10, done: true }); // une seule série réalisée
    w.date = Date.now() - 25 * 60_000;
    const saved = await finishWorkout(w);
    expect(saved.status).toBe('completed');
    expect(saved.exercises).toHaveLength(1);
    expect(saved.exercises[0].sets).toHaveLength(1);
    expect(JSON.stringify((await db.templates.get(t.id))!.exercises)).toBe(before);
    const sum = finishSummary(saved);
    expect(sum).toMatchObject({ exercises: 1, sets: 1 });
    expect(formatDuration(sum.duration!)).toBe('25 min');
    expect(formatDuration(65 * 60_000)).toBe('1 h 05');
  });
});
