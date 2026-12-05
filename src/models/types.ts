/**
 * Modèles de données de l'application.
 *
 * Règle d'or : une séance réalisée (Workout) contient une COPIE figée de tout
 * ce qui est nécessaire pour l'afficher (nom de l'exercice, unité, type, cibles).
 * Modifier un programme ou un exercice ne modifie donc jamais l'historique.
 * Le lien vers l'exercice se fait par `exerciseId`, identifiant permanent.
 */

export type WeightUnit = 'lb' | 'kg';

/** free = poids libre, machine, bodyweight = poids du corps, assisted = avec assistance */
export type ExerciseType = 'free' | 'machine' | 'bodyweight' | 'assisted';

export type MuscleGroup =
  | 'pectoraux'
  | 'dos'
  | 'epaules'
  | 'biceps'
  | 'triceps'
  | 'avant-bras'
  | 'quadriceps'
  | 'ischios'
  | 'fessiers'
  | 'mollets'
  | 'abdominaux'
  | 'lombaires'
  | 'trapezes'
  | 'adducteurs'
  | 'cardio';

export type Equipment =
  | 'barre'
  | 'halteres'
  | 'machine'
  | 'poulie'
  | 'poids-du-corps'
  | 'kettlebell'
  | 'barre-ez'
  | 'smith'
  | 'elastique'
  | 'autre';

export interface Exercise {
  id: string; // identifiant permanent, ne change jamais
  name: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  equipment: Equipment;
  unit: WeightUnit;
  type: ExerciseType;
  youtubeUrl?: string;
  /** Si défini, cet exercice est une variante de l'exercice parent (historique séparé). */
  variantOf?: string;
  builtin?: boolean;
  archived?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Program {
  id: string;
  name: string;
  archived: boolean;
  order: number;
  createdAt: number;
  updatedAt: number;
}

/** Une ligne d'exercice dans une séance-modèle. */
export interface TemplateExercise {
  id: string;
  exerciseId: string;
  sets: number;
  repsMin: number;
  repsMax: number; // = repsMin si nombre fixe
}

/** Séance-modèle d'un programme (ex. « Jour 1 : Pectoraux et triceps »). */
export interface WorkoutTemplate {
  id: string;
  programId: string;
  name: string;
  order: number;
  exercises: TemplateExercise[];
  createdAt: number;
  updatedAt: number;
}

export interface WorkoutSet {
  id: string;
  weight: number | null; // charge, lest (poids du corps) ou assistance (assisté)
  reps: number | null;
  done: boolean;
  warmup: boolean;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  /** Copies figées au moment de la séance */
  name: string;
  unit: WeightUnit;
  type: ExerciseType;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  targetSets: number;
  repsMin: number;
  repsMax: number;
  /** Ligne du modèle d'origine (pour proposer la mise à jour du programme) */
  templateExerciseId?: string;
  skipped: boolean;
  sets: WorkoutSet[];
}

export type WorkoutStatus = 'active' | 'completed';

export interface Workout {
  id: string;
  status: WorkoutStatus;
  name: string;
  programId?: string;
  programName?: string;
  templateId?: string;
  /** Début de la séance (ms). Sert de date de la séance. */
  date: number;
  finishedAt?: number;
  exercises: WorkoutExercise[];
  /** Index multi-entrées pour retrouver rapidement les séances d'un exercice */
  exerciseIds: string[];
  createdAt: number;
  updatedAt: number;
}

export type ThemeMode = 'auto' | 'light' | 'dark';

export interface Settings {
  defaultUnit: WeightUnit;
  theme: ThemeMode;
  incrementLb: number;
  incrementKg: number;
  activeProgramId: string | null;
  lastExportAt: number | null;
}

export const DEFAULT_SETTINGS: Settings = {
  defaultUnit: 'lb',
  theme: 'auto',
  incrementLb: 5,
  incrementKg: 2.5,
  activeProgramId: null,
  lastExportAt: null,
};

export interface KeyValue {
  key: string;
  value: unknown;
}
