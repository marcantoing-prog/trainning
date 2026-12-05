/**
 * Export CSV pour Excel : une ligne par série.
 * Format adapté à Excel en français : séparateur « ; », virgule décimale,
 * encodage UTF-8 avec BOM (accents correctement affichés).
 */
import type { Workout } from '../models/types';
import { TYPE_LABELS, MUSCLE_LABELS } from '../models/labels';
import { hasLoadVolume } from '../logic/stats';
import { dayKey } from '../logic/dates';

const hhmm = (t: number) => {
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const SEP = ';';

function cell(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'number' ? String(v).replace('.', ',') : v;
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function workoutsToCsv(workouts: Workout[]): string {
  const header = [
    'Date',
    'Heure',
    'Séance',
    'Programme',
    'Exercice',
    'Groupe musculaire',
    'Type',
    'Série',
    'Échauffement',
    'Poids',
    'Unité',
    'Répétitions',
    'Volume',
  ];
  const lines = [header.join(SEP)];
  const sorted = workouts.filter((w) => w.status === 'completed').sort((a, b) => a.date - b.date);
  for (const w of sorted) {
    for (const e of w.exercises) {
      let n = 0;
      for (const s of e.sets) {
        if (!s.done) continue;
        if (!s.warmup) n++;
        const vol = hasLoadVolume(e.type) && !s.warmup && s.weight !== null && s.reps !== null ? s.weight * s.reps : null;
        lines.push(
          [
            dayKey(w.date),
            hhmm(w.date),
            w.name,
            w.programName ?? '',
            e.name,
            MUSCLE_LABELS[e.primaryMuscle] ?? e.primaryMuscle,
            TYPE_LABELS[e.type],
            s.warmup ? 'É' : n,
            s.warmup ? 'oui' : 'non',
            s.weight,
            e.unit,
            s.reps,
            vol,
          ]
            .map(cell)
            .join(SEP),
        );
      }
    }
  }
  return '﻿' + lines.join('\r\n') + '\r\n';
}
