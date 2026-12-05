import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo } from 'react';
import { db } from '../data/db';
import { getSettings } from '../data/repo';
import { DEFAULT_SETTINGS, type Exercise, type Settings, type Workout } from '../models/types';

/** Paramètres (réactifs). */
export function useSettings(): Settings {
  return useLiveQuery(getSettings, [], DEFAULT_SETTINGS);
}

/** Tous les exercices, triés par nom. `undefined` pendant le chargement. */
export function useExercises(includeArchived = false): Exercise[] | undefined {
  return useLiveQuery(async () => {
    const all = await db.exercises.toArray();
    return all.filter((e) => includeArchived || !e.archived).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }, [includeArchived]);
}

export function useExerciseMap(): Map<string, Exercise> {
  const list = useExercises(true);
  return useMemo(() => new Map((list ?? []).map((e) => [e.id, e])), [list]);
}

/** Séances terminées, de la plus récente à la plus ancienne. */
export function useCompletedWorkouts(): Workout[] | undefined {
  return useLiveQuery(() => db.workouts.where('status').equals('completed').reverse().sortBy('date'), []);
}

/** Séance en cours. `null` s'il n'y en a pas, `undefined` pendant le chargement. */
export function useActiveWorkout(): Workout | null | undefined {
  return useLiveQuery(async () => (await db.workouts.where('status').equals('active').first()) ?? null, []);
}

/** Applique le thème (clair / sombre / automatique). */
export function useApplyTheme(theme: Settings['theme']): void {
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'auto' && mq.matches);
      document.documentElement.classList.toggle('dark', dark);
      const meta = document.querySelector('meta[name="theme-color"]');
      meta?.setAttribute('content', dark ? '#0b0b0c' : '#f2f2f5');
    };
    apply();
    try {
      localStorage.setItem('muscu-theme', theme);
    } catch {
      /* ignore */
    }
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
}
