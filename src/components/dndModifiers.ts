import type { Modifier } from '@dnd-kit/core';

/** Limite le glisser-déposer à l'axe vertical (évite d'installer @dnd-kit/modifiers). */
export const restrictToVerticalAxis: Modifier = ({ transform }) => ({ ...transform, x: 0 });
