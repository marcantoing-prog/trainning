import Dexie, { type EntityTable, type Table } from 'dexie';
import type { Exercise, KeyValue, Program, Workout, WorkoutTemplate } from '../models/types';
import { buildSeedExercises, englishNameFor } from './seed';

/**
 * Base de données locale (IndexedDB via Dexie).
 *
 * VERSIONNEMENT ET MIGRATIONS
 * ---------------------------
 * - Ne JAMAIS modifier une déclaration `db.version(n)` existante.
 * - Pour faire évoluer la structure, ajouter `db.version(n + 1).stores({...}).upgrade(tx => ...)`.
 *   Dexie conserve les données existantes et applique les migrations dans l'ordre.
 * - Augmenter aussi `DATA_SCHEMA_VERSION` et, si le format des objets change,
 *   compléter `migrateBackup()` dans services/backup.ts pour les anciennes sauvegardes JSON.
 */
export const DATA_SCHEMA_VERSION = 2;

export class MuscuDB extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>;
  programs!: EntityTable<Program, 'id'>;
  templates!: EntityTable<WorkoutTemplate, 'id'>;
  workouts!: EntityTable<Workout, 'id'>;
  settings!: EntityTable<KeyValue, 'key'>;

  constructor(name = 'muscu') {
    super(name);

    this.version(1).stores({
      exercises: 'id, name, primaryMuscle, equipment, variantOf',
      programs: 'id, archived, order',
      templates: 'id, programId, order',
      workouts: 'id, status, date, programId, templateId, *exerciseIds',
      settings: 'key',
    });

    // Version 2 (app 1.1) : noms des exercices de la bibliothèque en anglais.
    // Mêmes identifiants : programmes, historique et progression sont conservés.
    // Les noms personnalisés ne sont pas touchés ; les variantes voient seulement
    // leur préfixe traduit (« Développé couché — prise large » → « Bench Press — prise large »).
    this.version(2)
      .stores({})
      .upgrade(async (tx) => {
        await migrateNamesToEnglish(tx.table('exercises'), tx.table('workouts'));
      });

    // Exemple de future migration :
    // this.version(3).stores({ ... }).upgrade(async (tx) => {
    //   await tx.table('workouts').toCollection().modify((w) => { w.nouveauChamp = ...; });
    // });

    // Création initiale uniquement : bibliothèque d'exercices de base.
    this.on('populate', async (tx) => {
      await tx.table('exercises').bulkAdd(buildSeedExercises('lb'));
    });
  }
}

/** Traduit les noms des exercices de base (bibliothèque et copies figées dans l'historique). */
export async function migrateNamesToEnglish(exercises: Table<Exercise, string>, workouts: Table<Workout, string>): Promise<void> {
  const parentOf = new Map((await exercises.toArray()).map((e) => [e.id, e.variantOf]));
  await exercises.toCollection().modify((e) => {
    const n = englishNameFor(e.id, e.name, e.variantOf);
    if (n) e.name = n;
  });
  await workouts.toCollection().modify((w) => {
    for (const x of w.exercises) {
      const n = englishNameFor(x.exerciseId, x.name, parentOf.get(x.exerciseId));
      if (n) x.name = n;
    }
  });
}

export const db = new MuscuDB();

/** Demande au navigateur de ne pas effacer les données (si disponible). */
export async function requestPersistentStorage(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persist) return null;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}

export async function isStoragePersisted(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persisted) return null;
    return await navigator.storage.persisted();
  } catch {
    return null;
  }
}
