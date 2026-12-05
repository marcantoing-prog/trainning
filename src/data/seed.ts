import type { Equipment, Exercise, ExerciseType, MuscleGroup } from '../models/types';

/**
 * Bibliothèque initiale. Les identifiants sont fixes (« bi-… ») afin que de
 * futures versions puissent en ajouter sans créer de doublons.
 * Aucun lien YouTube n'est fourni : vous ajoutez les vôtres.
 */
type Row = [id: string, name: string, primary: MuscleGroup, secondary: MuscleGroup[], equipment: Equipment, type: ExerciseType];

const ROWS: Row[] = [
  // Pectoraux
  ['bi-bench-press', 'Développé couché', 'pectoraux', ['triceps', 'epaules'], 'barre', 'free'],
  ['bi-incline-bench', 'Développé incliné à la barre', 'pectoraux', ['epaules', 'triceps'], 'barre', 'free'],
  ['bi-db-bench', 'Développé couché aux haltères', 'pectoraux', ['triceps', 'epaules'], 'halteres', 'free'],
  ['bi-db-incline', 'Développé incliné aux haltères', 'pectoraux', ['epaules', 'triceps'], 'halteres', 'free'],
  ['bi-decline-bench', 'Développé décliné', 'pectoraux', ['triceps'], 'barre', 'free'],
  ['bi-chest-press', 'Développé pectoraux à la machine', 'pectoraux', ['triceps', 'epaules'], 'machine', 'machine'],
  ['bi-db-fly', 'Écarté aux haltères', 'pectoraux', ['epaules'], 'halteres', 'free'],
  ['bi-pec-deck', 'Pec deck (butterfly)', 'pectoraux', [], 'machine', 'machine'],
  ['bi-cable-crossover', 'Écarté à la poulie (crossover)', 'pectoraux', ['epaules'], 'poulie', 'machine'],
  ['bi-pushup', 'Pompes', 'pectoraux', ['triceps', 'epaules'], 'poids-du-corps', 'bodyweight'],
  ['bi-dips', 'Dips', 'pectoraux', ['triceps', 'epaules'], 'poids-du-corps', 'bodyweight'],
  ['bi-assisted-dips', 'Dips assistés', 'pectoraux', ['triceps'], 'machine', 'assisted'],
  // Dos
  ['bi-deadlift', 'Soulevé de terre', 'dos', ['ischios', 'fessiers', 'lombaires', 'trapezes'], 'barre', 'free'],
  ['bi-pullup', 'Tractions', 'dos', ['biceps'], 'poids-du-corps', 'bodyweight'],
  ['bi-chinup', 'Tractions supination', 'dos', ['biceps'], 'poids-du-corps', 'bodyweight'],
  ['bi-assisted-pullup', 'Tractions assistées', 'dos', ['biceps'], 'machine', 'assisted'],
  ['bi-lat-pulldown', 'Tirage vertical (poulie haute)', 'dos', ['biceps'], 'poulie', 'machine'],
  ['bi-seated-row', 'Tirage horizontal (poulie basse)', 'dos', ['biceps', 'trapezes'], 'poulie', 'machine'],
  ['bi-barbell-row', 'Rowing barre', 'dos', ['biceps', 'lombaires'], 'barre', 'free'],
  ['bi-db-row', 'Rowing haltère un bras', 'dos', ['biceps'], 'halteres', 'free'],
  ['bi-tbar-row', 'Rowing T-bar', 'dos', ['biceps', 'trapezes'], 'barre', 'free'],
  ['bi-machine-row', 'Rowing à la machine', 'dos', ['biceps'], 'machine', 'machine'],
  ['bi-straight-arm-pulldown', 'Pull-over à la poulie', 'dos', [], 'poulie', 'machine'],
  ['bi-back-extension', 'Extensions lombaires', 'lombaires', ['fessiers', 'ischios'], 'poids-du-corps', 'bodyweight'],
  // Épaules
  ['bi-ohp', 'Développé militaire', 'epaules', ['triceps'], 'barre', 'free'],
  ['bi-db-shoulder-press', 'Développé épaules aux haltères', 'epaules', ['triceps'], 'halteres', 'free'],
  ['bi-machine-shoulder-press', 'Développé épaules à la machine', 'epaules', ['triceps'], 'machine', 'machine'],
  ['bi-lateral-raise', 'Élévations latérales', 'epaules', [], 'halteres', 'free'],
  ['bi-cable-lateral-raise', 'Élévations latérales à la poulie', 'epaules', [], 'poulie', 'machine'],
  ['bi-front-raise', 'Élévations frontales', 'epaules', [], 'halteres', 'free'],
  ['bi-rear-delt-fly', 'Oiseau (deltoïdes postérieurs)', 'epaules', ['trapezes'], 'halteres', 'free'],
  ['bi-reverse-pec-deck', 'Pec deck inversé', 'epaules', ['trapezes'], 'machine', 'machine'],
  ['bi-face-pull', 'Face pull', 'epaules', ['trapezes'], 'poulie', 'machine'],
  ['bi-upright-row', 'Tirage menton', 'epaules', ['trapezes'], 'barre', 'free'],
  ['bi-shrug', 'Haussements d’épaules (shrugs)', 'trapezes', [], 'halteres', 'free'],
  // Biceps
  ['bi-barbell-curl', 'Curl barre', 'biceps', ['avant-bras'], 'barre', 'free'],
  ['bi-ez-curl', 'Curl barre EZ', 'biceps', ['avant-bras'], 'barre-ez', 'free'],
  ['bi-db-curl', 'Curl haltères', 'biceps', ['avant-bras'], 'halteres', 'free'],
  ['bi-hammer-curl', 'Curl marteau', 'biceps', ['avant-bras'], 'halteres', 'free'],
  ['bi-incline-curl', 'Curl incliné', 'biceps', [], 'halteres', 'free'],
  ['bi-preacher-curl', 'Curl pupitre', 'biceps', [], 'barre-ez', 'free'],
  ['bi-cable-curl', 'Curl à la poulie', 'biceps', [], 'poulie', 'machine'],
  // Triceps
  ['bi-pushdown', 'Extension triceps à la poulie', 'triceps', [], 'poulie', 'machine'],
  ['bi-rope-pushdown', 'Extension triceps à la corde', 'triceps', [], 'poulie', 'machine'],
  ['bi-skullcrusher', 'Barre au front', 'triceps', [], 'barre-ez', 'free'],
  ['bi-overhead-ext', 'Extension triceps au-dessus de la tête', 'triceps', [], 'halteres', 'free'],
  ['bi-close-grip-bench', 'Développé couché prise serrée', 'triceps', ['pectoraux'], 'barre', 'free'],
  ['bi-bench-dips', 'Dips entre bancs', 'triceps', [], 'poids-du-corps', 'bodyweight'],
  // Jambes
  ['bi-squat', 'Squat', 'quadriceps', ['fessiers', 'ischios', 'lombaires'], 'barre', 'free'],
  ['bi-front-squat', 'Squat avant', 'quadriceps', ['fessiers'], 'barre', 'free'],
  ['bi-leg-press', 'Presse à cuisses', 'quadriceps', ['fessiers', 'ischios'], 'machine', 'machine'],
  ['bi-hack-squat', 'Hack squat', 'quadriceps', ['fessiers'], 'machine', 'machine'],
  ['bi-leg-extension', 'Leg extension', 'quadriceps', [], 'machine', 'machine'],
  ['bi-lunge', 'Fentes', 'quadriceps', ['fessiers', 'ischios'], 'halteres', 'free'],
  ['bi-bulgarian-split-squat', 'Squat bulgare', 'quadriceps', ['fessiers'], 'halteres', 'free'],
  ['bi-goblet-squat', 'Goblet squat', 'quadriceps', ['fessiers'], 'halteres', 'free'],
  ['bi-rdl', 'Soulevé de terre roumain', 'ischios', ['fessiers', 'lombaires'], 'barre', 'free'],
  ['bi-lying-leg-curl', 'Leg curl allongé', 'ischios', [], 'machine', 'machine'],
  ['bi-seated-leg-curl', 'Leg curl assis', 'ischios', [], 'machine', 'machine'],
  ['bi-hip-thrust', 'Hip thrust', 'fessiers', ['ischios'], 'barre', 'free'],
  ['bi-glute-kickback', 'Kickback fessiers à la poulie', 'fessiers', [], 'poulie', 'machine'],
  ['bi-hip-abduction', 'Abduction de hanche (machine)', 'fessiers', [], 'machine', 'machine'],
  ['bi-hip-adduction', 'Adduction de hanche (machine)', 'adducteurs', [], 'machine', 'machine'],
  ['bi-standing-calf', 'Mollets debout', 'mollets', [], 'machine', 'machine'],
  ['bi-seated-calf', 'Mollets assis', 'mollets', [], 'machine', 'machine'],
  // Abdominaux
  ['bi-crunch', 'Crunch', 'abdominaux', [], 'poids-du-corps', 'bodyweight'],
  ['bi-cable-crunch', 'Crunch à la poulie', 'abdominaux', [], 'poulie', 'machine'],
  ['bi-hanging-leg-raise', 'Relevés de jambes suspendu', 'abdominaux', [], 'poids-du-corps', 'bodyweight'],
  ['bi-ab-machine', 'Crunch à la machine', 'abdominaux', [], 'machine', 'machine'],
  ['bi-ab-wheel', 'Roue abdominale', 'abdominaux', [], 'autre', 'bodyweight'],
  ['bi-russian-twist', 'Rotations russes', 'abdominaux', [], 'poids-du-corps', 'bodyweight'],
  // Avant-bras
  ['bi-wrist-curl', 'Curl poignets', 'avant-bras', [], 'barre', 'free'],
];

export function buildSeedExercises(unit: 'lb' | 'kg', now = Date.now()): Exercise[] {
  return ROWS.map(([id, name, primaryMuscle, secondaryMuscles, equipment, type]) => ({
    id,
    name,
    primaryMuscle,
    secondaryMuscles,
    equipment,
    type,
    unit,
    builtin: true,
    createdAt: now,
    updatedAt: now,
  }));
}

/** Programme d'exemple proposé (jamais créé automatiquement). */
export const EXAMPLE_PROGRAM = {
  name: 'Musculation 4 jours',
  days: [
    {
      name: 'Jour 1 : Pectoraux et triceps',
      exercises: [
        ['bi-bench-press', 3, 8, 12],
        ['bi-db-incline', 3, 8, 12],
        ['bi-pec-deck', 3, 10, 15],
        ['bi-rope-pushdown', 3, 10, 15],
        ['bi-overhead-ext', 3, 10, 12],
      ],
    },
    {
      name: 'Jour 2 : Dos et biceps',
      exercises: [
        ['bi-lat-pulldown', 3, 8, 12],
        ['bi-seated-row', 3, 8, 12],
        ['bi-db-row', 3, 8, 12],
        ['bi-ez-curl', 3, 8, 12],
        ['bi-hammer-curl', 3, 10, 12],
      ],
    },
    {
      name: 'Jour 3 : Jambes',
      exercises: [
        ['bi-squat', 3, 6, 10],
        ['bi-leg-press', 3, 10, 12],
        ['bi-rdl', 3, 8, 10],
        ['bi-lying-leg-curl', 3, 10, 12],
        ['bi-standing-calf', 4, 10, 15],
      ],
    },
    {
      name: 'Jour 4 : Épaules et abdominaux',
      exercises: [
        ['bi-ohp', 3, 6, 10],
        ['bi-lateral-raise', 4, 12, 15],
        ['bi-reverse-pec-deck', 3, 12, 15],
        ['bi-cable-crunch', 3, 10, 15],
        ['bi-hanging-leg-raise', 3, 10, 15],
      ],
    },
  ] as { name: string; exercises: [string, number, number, number][] }[],
};
