import type { WeightUnit } from '../models/types';

export const LB_PER_KG = 2.2046226218;

export function convertWeight(value: number, from: WeightUnit, to: WeightUnit): number {
  if (from === to) return value;
  return from === 'kg' ? value * LB_PER_KG : value / LB_PER_KG;
}

/** Arrondit au pas donné (ex. 0.5) et corrige les erreurs de virgule flottante. */
export function roundTo(value: number, step: number): number {
  if (!step || step <= 0) return value;
  return Math.round(Math.round(value / step) * step * 1000) / 1000;
}

/** Conversion utilisée pour le préremplissage : résultat arrondi à 0,5. */
export function convertForEntry(value: number, from: WeightUnit, to: WeightUnit): number {
  if (from === to) return value;
  return roundTo(convertWeight(value, from, to), 0.5);
}

/** Formatage français : 102.5 → « 102,5 », 100 → « 100 ». */
export function fmtNum(value: number | null | undefined, maxDecimals = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return value.toLocaleString('fr-CA', { maximumFractionDigits: maxDecimals, minimumFractionDigits: 0 });
}

export function fmtWeight(value: number | null | undefined, unit: WeightUnit): string {
  if (value === null || value === undefined) return '—';
  return `${fmtNum(value)} ${unit}`;
}

/** Lit une saisie (accepte la virgule). Retourne null si vide ou invalide. */
export function parseNum(input: string): number | null {
  const s = input.trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
