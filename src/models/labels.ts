import type { Equipment, ExerciseType, MuscleGroup } from './types';

export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  pectoraux: 'Pectoraux',
  dos: 'Dos',
  epaules: 'Épaules',
  biceps: 'Biceps',
  triceps: 'Triceps',
  'avant-bras': 'Avant-bras',
  quadriceps: 'Quadriceps',
  ischios: 'Ischio-jambiers',
  fessiers: 'Fessiers',
  mollets: 'Mollets',
  abdominaux: 'Abdominaux',
  lombaires: 'Lombaires',
  trapezes: 'Trapèzes',
  adducteurs: 'Adducteurs',
  cardio: 'Cardio',
};

export const MUSCLES = Object.keys(MUSCLE_LABELS) as MuscleGroup[];

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  barre: 'Barre',
  halteres: 'Haltères',
  machine: 'Machine',
  poulie: 'Poulie',
  'poids-du-corps': 'Poids du corps',
  kettlebell: 'Kettlebell',
  'barre-ez': 'Barre EZ',
  smith: 'Smith machine',
  elastique: 'Élastique',
  autre: 'Autre',
};

export const EQUIPMENTS = Object.keys(EQUIPMENT_LABELS) as Equipment[];

export const TYPE_LABELS: Record<ExerciseType, string> = {
  free: 'Poids libre',
  machine: 'Machine',
  bodyweight: 'Poids du corps',
  assisted: 'Avec assistance',
};

export const TYPES = Object.keys(TYPE_LABELS) as ExerciseType[];

/** Libellé du champ « poids » selon le type d'exercice */
export function weightFieldLabel(type: ExerciseType): string {
  if (type === 'bodyweight') return 'Lest';
  if (type === 'assisted') return 'Assist.';
  return 'Poids';
}
