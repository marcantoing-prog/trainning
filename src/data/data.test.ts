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
    expect(after.exercises[0].name).toBe('Développé couché');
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
