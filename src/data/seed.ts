import type { Equipment, Exercise, ExerciseType, MuscleGroup } from '../models/types';

/**
 * Bibliothèque initiale. Les identifiants sont fixes (« bi-… ») afin que de
 * futures versions puissent en ajouter sans créer de doublons.
 * Aucun lien YouTube n'est fourni : vous ajoutez les vôtres.
 *
 * Noms en anglais (appellations courantes en salle). Le nom français d'origine
 * est conservé pour la recherche (« développé » trouve « Bench Press ») et pour
 * la migration des données créées avec la version 1.0.
 */
type Row = [id: string, name: string, frenchName: string, primary: MuscleGroup, secondary: MuscleGroup[], equipment: Equipment, type: ExerciseType];

const ROWS: Row[] = [
  // Pectoraux
  ['bi-bench-press', 'Bench Press', 'Développé couché', 'pectoraux', ['triceps', 'epaules'], 'barre', 'free'],
  ['bi-incline-bench', 'Incline Bench Press', 'Développé incliné à la barre', 'pectoraux', ['epaules', 'triceps'], 'barre', 'free'],
  ['bi-db-bench', 'Dumbbell Bench Press', 'Développé couché aux haltères', 'pectoraux', ['triceps', 'epaules'], 'halteres', 'free'],
  ['bi-db-incline', 'Incline Dumbbell Press', 'Développé incliné aux haltères', 'pectoraux', ['epaules', 'triceps'], 'halteres', 'free'],
  ['bi-decline-bench', 'Decline Bench Press', 'Développé décliné', 'pectoraux', ['triceps'], 'barre', 'free'],
  ['bi-chest-press', 'Machine Chest Press', 'Développé pectoraux à la machine', 'pectoraux', ['triceps', 'epaules'], 'machine', 'machine'],
  ['bi-db-fly', 'Dumbbell Fly', 'Écarté aux haltères', 'pectoraux', ['epaules'], 'halteres', 'free'],
  ['bi-pec-deck', 'Pec Deck', 'Pec deck (butterfly)', 'pectoraux', [], 'machine', 'machine'],
  ['bi-cable-crossover', 'Cable Crossover', 'Écarté à la poulie (crossover)', 'pectoraux', ['epaules'], 'poulie', 'machine'],
  ['bi-pushup', 'Push-Up', 'Pompes', 'pectoraux', ['triceps', 'epaules'], 'poids-du-corps', 'bodyweight'],
  ['bi-dips', 'Dips', 'Dips', 'pectoraux', ['triceps', 'epaules'], 'poids-du-corps', 'bodyweight'],
  ['bi-assisted-dips', 'Assisted Dips', 'Dips assistés', 'pectoraux', ['triceps'], 'machine', 'assisted'],
  // Dos
  ['bi-deadlift', 'Deadlift', 'Soulevé de terre', 'dos', ['ischios', 'fessiers', 'lombaires', 'trapezes'], 'barre', 'free'],
  ['bi-pullup', 'Pull-Up', 'Tractions', 'dos', ['biceps'], 'poids-du-corps', 'bodyweight'],
  ['bi-chinup', 'Chin-Up', 'Tractions supination', 'dos', ['biceps'], 'poids-du-corps', 'bodyweight'],
  ['bi-assisted-pullup', 'Assisted Pull-Up', 'Tractions assistées', 'dos', ['biceps'], 'machine', 'assisted'],
  ['bi-lat-pulldown', 'Lat Pulldown', 'Tirage vertical (poulie haute)', 'dos', ['biceps'], 'poulie', 'machine'],
  ['bi-seated-row', 'Seated Cable Row', 'Tirage horizontal (poulie basse)', 'dos', ['biceps', 'trapezes'], 'poulie', 'machine'],
  ['bi-barbell-row', 'Barbell Row', 'Rowing barre', 'dos', ['biceps', 'lombaires'], 'barre', 'free'],
  ['bi-db-row', 'Single-Arm Dumbbell Row', 'Rowing haltère un bras', 'dos', ['biceps'], 'halteres', 'free'],
  ['bi-tbar-row', 'T-Bar Row', 'Rowing T-bar', 'dos', ['biceps', 'trapezes'], 'barre', 'free'],
  ['bi-machine-row', 'Machine Row', 'Rowing à la machine', 'dos', ['biceps'], 'machine', 'machine'],
  ['bi-straight-arm-pulldown', 'Straight-Arm Pulldown', 'Pull-over à la poulie', 'dos', [], 'poulie', 'machine'],
  ['bi-back-extension', 'Back Extension', 'Extensions lombaires', 'lombaires', ['fessiers', 'ischios'], 'poids-du-corps', 'bodyweight'],
  // Épaules
  ['bi-ohp', 'Overhead Press', 'Développé militaire', 'epaules', ['triceps'], 'barre', 'free'],
  ['bi-db-shoulder-press', 'Dumbbell Shoulder Press', 'Développé épaules aux haltères', 'epaules', ['triceps'], 'halteres', 'free'],
  ['bi-machine-shoulder-press', 'Machine Shoulder Press', 'Développé épaules à la machine', 'epaules', ['triceps'], 'machine', 'machine'],
  ['bi-lateral-raise', 'Lateral Raise', 'Élévations latérales', 'epaules', [], 'halteres', 'free'],
  ['bi-cable-lateral-raise', 'Cable Lateral Raise', 'Élévations latérales à la poulie', 'epaules', [], 'poulie', 'machine'],
  ['bi-front-raise', 'Front Raise', 'Élévations frontales', 'epaules', [], 'halteres', 'free'],
  ['bi-rear-delt-fly', 'Rear Delt Fly', 'Oiseau (deltoïdes postérieurs)', 'epaules', ['trapezes'], 'halteres', 'free'],
  ['bi-reverse-pec-deck', 'Reverse Pec Deck', 'Pec deck inversé', 'epaules', ['trapezes'], 'machine', 'machine'],
  ['bi-face-pull', 'Face Pull', 'Face pull', 'epaules', ['trapezes'], 'poulie', 'machine'],
  ['bi-upright-row', 'Upright Row', 'Tirage menton', 'epaules', ['trapezes'], 'barre', 'free'],
  ['bi-shrug', 'Dumbbell Shrug', 'Haussements d’épaules (shrugs)', 'trapezes', [], 'halteres', 'free'],
  // Biceps
  ['bi-barbell-curl', 'Barbell Curl', 'Curl barre', 'biceps', ['avant-bras'], 'barre', 'free'],
  ['bi-ez-curl', 'EZ-Bar Curl', 'Curl barre EZ', 'biceps', ['avant-bras'], 'barre-ez', 'free'],
  ['bi-db-curl', 'Dumbbell Curl', 'Curl haltères', 'biceps', ['avant-bras'], 'halteres', 'free'],
  ['bi-hammer-curl', 'Hammer Curl', 'Curl marteau', 'biceps', ['avant-bras'], 'halteres', 'free'],
  ['bi-incline-curl', 'Incline Dumbbell Curl', 'Curl incliné', 'biceps', [], 'halteres', 'free'],
  ['bi-preacher-curl', 'Preacher Curl', 'Curl pupitre', 'biceps', [], 'barre-ez', 'free'],
  ['bi-cable-curl', 'Cable Curl', 'Curl à la poulie', 'biceps', [], 'poulie', 'machine'],
  // Triceps
  ['bi-pushdown', 'Triceps Pushdown', 'Extension triceps à la poulie', 'triceps', [], 'poulie', 'machine'],
  ['bi-rope-pushdown', 'Rope Pushdown', 'Extension triceps à la corde', 'triceps', [], 'poulie', 'machine'],
  ['bi-skullcrusher', 'Skull Crusher', 'Barre au front', 'triceps', [], 'barre-ez', 'free'],
  ['bi-overhead-ext', 'Overhead Triceps Extension', 'Extension triceps au-dessus de la tête', 'triceps', [], 'halteres', 'free'],
  ['bi-close-grip-bench', 'Close-Grip Bench Press', 'Développé couché prise serrée', 'triceps', ['pectoraux'], 'barre', 'free'],
  ['bi-bench-dips', 'Bench Dips', 'Dips entre bancs', 'triceps', [], 'poids-du-corps', 'bodyweight'],
  // Jambes
  ['bi-squat', 'Back Squat', 'Squat', 'quadriceps', ['fessiers', 'ischios', 'lombaires'], 'barre', 'free'],
  ['bi-front-squat', 'Front Squat', 'Squat avant', 'quadriceps', ['fessiers'], 'barre', 'free'],
  ['bi-leg-press', 'Leg Press', 'Presse à cuisses', 'quadriceps', ['fessiers', 'ischios'], 'machine', 'machine'],
  ['bi-hack-squat', 'Hack Squat', 'Hack squat', 'quadriceps', ['fessiers'], 'machine', 'machine'],
  ['bi-leg-extension', 'Leg Extension', 'Leg extension', 'quadriceps', [], 'machine', 'machine'],
  ['bi-lunge', 'Dumbbell Lunge', 'Fentes', 'quadriceps', ['fessiers', 'ischios'], 'halteres', 'free'],
  ['bi-bulgarian-split-squat', 'Bulgarian Split Squat', 'Squat bulgare', 'quadriceps', ['fessiers'], 'halteres', 'free'],
  ['bi-goblet-squat', 'Goblet Squat', 'Goblet squat', 'quadriceps', ['fessiers'], 'halteres', 'free'],
  ['bi-rdl', 'Romanian Deadlift', 'Soulevé de terre roumain', 'ischios', ['fessiers', 'lombaires'], 'barre', 'free'],
  ['bi-lying-leg-curl', 'Lying Leg Curl', 'Leg curl allongé', 'ischios', [], 'machine', 'machine'],
  ['bi-seated-leg-curl', 'Seated Leg Curl', 'Leg curl assis', 'ischios', [], 'machine', 'machine'],
  ['bi-hip-thrust', 'Hip Thrust', 'Hip thrust', 'fessiers', ['ischios'], 'barre', 'free'],
  ['bi-glute-kickback', 'Cable Glute Kickback', 'Kickback fessiers à la poulie', 'fessiers', [], 'poulie', 'machine'],
  ['bi-hip-abduction', 'Hip Abduction Machine', 'Abduction de hanche (machine)', 'fessiers', [], 'machine', 'machine'],
  ['bi-hip-adduction', 'Hip Adduction Machine', 'Adduction de hanche (machine)', 'adducteurs', [], 'machine', 'machine'],
  ['bi-standing-calf', 'Standing Calf Raise', 'Mollets debout', 'mollets', [], 'machine', 'machine'],
  ['bi-seated-calf', 'Seated Calf Raise', 'Mollets assis', 'mollets', [], 'machine', 'machine'],
  // Abdominaux
  ['bi-crunch', 'Crunch', 'Crunch', 'abdominaux', [], 'poids-du-corps', 'bodyweight'],
  ['bi-cable-crunch', 'Cable Crunch', 'Crunch à la poulie', 'abdominaux', [], 'poulie', 'machine'],
  ['bi-hanging-leg-raise', 'Hanging Leg Raise', 'Relevés de jambes suspendu', 'abdominaux', [], 'poids-du-corps', 'bodyweight'],
  ['bi-ab-machine', 'Ab Crunch Machine', 'Crunch à la machine', 'abdominaux', [], 'machine', 'machine'],
  ['bi-ab-wheel', 'Ab Wheel Rollout', 'Roue abdominale', 'abdominaux', [], 'autre', 'bodyweight'],
  ['bi-russian-twist', 'Russian Twist', 'Rotations russes', 'abdominaux', [], 'poids-du-corps', 'bodyweight'],
  // Avant-bras
  ['bi-wrist-curl', 'Wrist Curl', 'Curl poignets', 'avant-bras', [], 'barre', 'free'],
];

export function buildSeedExercises(unit: 'lb' | 'kg', now = Date.now()): Exercise[] {
  return ROWS.map(([id, name, , primaryMuscle, secondaryMuscles, equipment, type]) => ({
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

/** Nom anglais de chaque exercice de base, par identifiant. */
export const ENGLISH_NAMES: Record<string, string> = Object.fromEntries(ROWS.map((r) => [r[0], r[1]]));

/** Ancien nom français de chaque exercice de base, par identifiant (version 1.0). */
export const FRENCH_NAMES: Record<string, string> = Object.fromEntries(ROWS.map((r) => [r[0], r[2]]));

/**
 * Nom anglais correspondant à un ancien nom français.
 * - nom identique à l'ancien nom de base → nom anglais ;
 * - variante créée à partir de celui-ci (« Développé couché — prise large ») → préfixe traduit ;
 * - sinon (nom personnalisé) → inchangé (null).
 */
export function englishNameFor(exerciseId: string, currentName: string, parentId?: string): string | null {
  const id = FRENCH_NAMES[exerciseId] ? exerciseId : parentId && FRENCH_NAMES[parentId] ? parentId : null;
  if (!id) return null;
  const fr = FRENCH_NAMES[id];
  if (currentName === fr) return ENGLISH_NAMES[id];
  if (currentName.startsWith(fr + ' ')) return ENGLISH_NAMES[id] + currentName.slice(fr.length);
  return null;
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
