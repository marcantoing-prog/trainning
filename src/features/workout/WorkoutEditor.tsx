import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Exercise, Workout, WorkoutExercise, WorkoutSet } from '../../models/types';
import { useExerciseMap, useSettings } from '../../hooks/useData';
import { deleteWorkout, finishWorkout, saveWorkout, workoutsWithExercise, lastPerformance } from '../../data/repo';
import { exerciseSessions, priorBest } from '../../logic/stats';
import { findLastPerformance, insertWarmup, makeExtraSet, newWorkoutExercise, replaceExercise } from '../../logic/workout';
import { fmtLongDate, fromDateInput, toDateInput } from '../../logic/dates';
import { ExerciseCard, type ExerciseContext } from './ExerciseCard';
import { ExercisePicker } from '../library/ExercisePicker';
import { ExerciseHistorySheet } from './ExerciseHistorySheet';
import { ActionSheet, Sheet } from '../../components/Sheet';
import { SortableList } from '../../components/SortableList';
import { useDialogs } from '../../components/Dialogs';
import { Button, TextInput } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { openVideo } from '../library/ExerciseDetailPage';
import { uid } from '../../logic/ids';

type Mode = 'live' | 'edit';

/**
 * Éditeur de séance, utilisé pour :
 * - la séance en cours (mode 'live')
 * - la modification d'une séance passée ou la saisie manuelle (mode 'edit')
 *
 * Chaque modification est immédiatement écrite dans IndexedDB (file d'écriture
 * ordonnée) : fermer l'application à tout moment ne perd rien.
 */
export function WorkoutEditor({ initial, mode }: { initial: Workout; mode: Mode }) {
  const nav = useNavigate();
  const settings = useSettings();
  const exMap = useExerciseMap();
  const { confirm, prompt, toast } = useDialogs();

  const [w, setW] = useState<Workout>(initial);
  const wRef = useRef(w);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const commit = useCallback(
    (next: Workout) => {
      wRef.current = next;
      setW(next);
      queue.current = queue.current
        .then(() => saveWorkout(next))
        .catch(() => toast('Erreur de sauvegarde — réessayez'));
    },
    [toast],
  );
  const update = useCallback((fn: (w: Workout) => Workout) => commit(fn(wRef.current)), [commit]);
  const updateEx = useCallback(
    (exId: string, fn: (e: WorkoutExercise) => WorkoutExercise) => update((w) => ({ ...w, exercises: w.exercises.map((e) => (e.id === exId ? fn(e) : e)) })),
    [update],
  );

  // ── Contexte par exercice : dernière réalisation + meilleures performances antérieures
  const [ctx, setCtx] = useState<Record<string, ExerciseContext>>({});
  const idsKey = [...new Set(w.exercises.map((e) => `${e.exerciseId}:${e.unit}`))].sort().join('|');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const next: Record<string, ExerciseContext> = {};
      for (const e of wRef.current.exercises) {
        if (next[e.exerciseId]) continue;
        const prior = (await workoutsWithExercise(e.exerciseId)).filter(
          (x) => x.id !== wRef.current.id && x.status === 'completed' && (mode === 'live' || x.date < wRef.current.date),
        );
        next[e.exerciseId] = {
          last: findLastPerformance(prior, e.exerciseId),
          best: priorBest(exerciseSessions(prior, e.exerciseId, e.unit), e.type),
        };
      }
      if (!cancelled) setCtx(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [idsKey, w.date, mode]);

  // ── Série sélectionnée (affiche les boutons + / −)
  const [selected, setSelected] = useState<string | null>(null);
  const current = useMemo(() => {
    if (mode === 'edit') return null;
    for (const e of w.exercises) {
      if (e.skipped) continue;
      const s = e.sets.find((x) => !x.done);
      if (s) return s.id;
    }
    return null;
  }, [w, mode]);
  const sel = selected && w.exercises.some((e) => e.sets.some((s) => s.id === selected)) ? selected : current;

  // ── Feuilles et menus
  const [picker, setPicker] = useState<{ replaceExId?: string } | null>(null);
  const [exMenu, setExMenu] = useState<string | null>(null);
  const [setMenu, setSetMenu] = useState<{ exId: string; setId: string } | null>(null);
  const [historyFor, setHistoryFor] = useState<WorkoutExercise | null>(null);
  const [reorder, setReorder] = useState(false);
  const [mainMenu, setMainMenu] = useState(false);
  const [finishing, setFinishing] = useState(false);

  /**
   * Fin de séance immédiate, sans avertissement ni confirmation, quel que soit
   * l'avancement : seules les séries validées sont enregistrées, et le programme
   * n'est jamais modifié.
   */
  const finish = async () => {
    if (finishing) return;
    setFinishing(true);
    (document.activeElement as HTMLElement | null)?.blur?.();
    try {
      await queue.current;
      const saved = await finishWorkout(wRef.current);
      nav(`/bravo/${saved.id}`, { replace: true });
    } catch {
      setFinishing(false);
      toast('Erreur d’enregistrement — réessayez');
    }
  };

  const menuEx = w.exercises.find((e) => e.id === exMenu) ?? null;

  // ── Actions sur les séries
  const changeSet = (exId: string, setId: string, patch: Partial<WorkoutSet>) =>
    updateEx(exId, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }));

  /** Suppression immédiate (sans confirmation), annulable quelques secondes. */
  const deleteSet = (exId: string, setId: string) => {
    const e = wRef.current.exercises.find((x) => x.id === exId);
    const index = e?.sets.findIndex((s) => s.id === setId) ?? -1;
    if (!e || index < 0) return;
    const removed = e.sets[index];
    updateEx(exId, (x) => ({ ...x, sets: x.sets.filter((s) => s.id !== setId) }));
    if (selected === setId) setSelected(null);
    toast('Série supprimée', {
      label: 'Annuler',
      onClick: () =>
        updateEx(exId, (x) => {
          if (x.sets.some((s) => s.id === removed.id)) return x;
          const sets = [...x.sets];
          sets.splice(Math.min(index, sets.length), 0, removed);
          return { ...x, sets };
        }),
    });
  };

  const toggleDone = (exId: string, setId: string) => {
    const e = wRef.current.exercises.find((x) => x.id === exId);
    if (!e) return;
    const idx = e.sets.findIndex((s) => s.id === setId);
    const wasDone = e.sets[idx]?.done;
    changeSet(exId, setId, { done: !wasDone });
    if (!wasDone) {
      const next = e.sets.slice(idx + 1).find((s) => !s.done);
      setSelected(next?.id ?? null);
      (document.activeElement as HTMLElement | null)?.blur?.();
    }
  };

  const addExercise = async (ex: Exercise) => {
    const last = await lastPerformance(ex.id, mode === 'edit' ? { before: wRef.current.date, excludeId: wRef.current.id } : { excludeId: wRef.current.id });
    const sets = Math.max(1, last?.working.length || 3);
    const we = newWorkoutExercise(ex, { sets, repsMin: 8, repsMax: 12 }, last);
    if (mode === 'edit') we.sets = we.sets.map((s) => ({ ...s, done: s.reps !== null }));
    update((w) => ({ ...w, exercises: [...w.exercises, we] }));
    setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }), 50);
  };

  const replace = async (exId: string, ex: Exercise) => {
    const last = await lastPerformance(ex.id, mode === 'edit' ? { before: wRef.current.date, excludeId: wRef.current.id } : { excludeId: wRef.current.id });
    updateEx(exId, (e) => replaceExercise(e, ex, last));
  };

  const discard = async () => {
    const ok = await confirm({
      title: 'Abandonner la séance ?',
      message: 'La séance en cours sera supprimée, sans rien enregistrer dans l’historique.',
      confirmLabel: 'Abandonner',
      destructive: true,
    });
    if (!ok) return;
    await queue.current;
    await deleteWorkout(wRef.current.id);
    nav('/', { replace: true });
  };

  const saveEdit = async () => {
    await queue.current;
    const saved = await finishWorkout(wRef.current);
    toast('Séance enregistrée');
    nav(`/historique/${saved.id}`, { replace: true });
  };

  const setMenuData = setMenu ? w.exercises.find((e) => e.id === setMenu.exId) : undefined;
  const setMenuSet = setMenuData?.sets.find((s) => s.id === setMenu?.setId);
  const totalDone = w.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);

  return (
    <div className="scroll-area min-h-full">
      {/* En-tête */}
      <header className="pt-safe sticky top-0 z-20 bg-bg/85 backdrop-blur-xl">
        <div className="flex h-14 items-center gap-2 px-4">
          {mode === 'edit' && (
            <button className="press -ml-2 flex h-11 items-center text-accent" onClick={() => nav(-1)} aria-label="Retour">
              <Icon name="chevronLeft" size={26} />
            </button>
          )}
          <button className="min-w-0 flex-1 text-left" onClick={() => setMainMenu(true)}>
            <div className="truncate text-[18px] leading-tight font-semibold">{w.name}</div>
            <div className="truncate text-[13px] text-muted">
              {fmtLongDate(w.date)}
              {mode === 'live' && totalDone > 0 ? ` · ${totalDone} série${totalDone > 1 ? 's' : ''} réalisée${totalDone > 1 ? 's' : ''}` : ''}
            </div>
          </button>
          <button className="press flex h-10 w-10 items-center justify-center rounded-full text-muted" onClick={() => setMainMenu(true)} aria-label="Options de la séance">
            <Icon name="more" size={24} />
          </button>
          {mode === 'live' ? (
            <Button size="sm" variant="success" onClick={finish} disabled={finishing} className="px-4">
              Terminer
            </Button>
          ) : (
            <Button size="sm" onClick={saveEdit} className="px-4">
              Enregistrer
            </Button>
          )}
        </div>
      </header>

      {mode === 'edit' && (
        <div className="mx-4 mt-3 grid grid-cols-2 gap-2">
          <TextInput
            label="Date"
            type="date"
            value={toDateInput(w.date)}
            max={toDateInput(Date.now())}
            onChange={(e) => {
              if (!e.target.value) return;
              const d = new Date(w.date);
              update((x) => ({ ...x, date: fromDateInput(e.target.value, d.getHours()) }));
            }}
          />
          <TextInput label="Nom" value={w.name} onChange={(e) => update((x) => ({ ...x, name: e.target.value }))} />
        </div>
      )}

      <div className="mx-3 mt-3 space-y-3">
        {w.exercises.length === 0 && (
          <div className="rounded-2xl bg-card px-6 py-10 text-center">
            <div className="text-[17px] font-semibold">Séance vide</div>
            <div className="mt-1 text-[15px] text-muted">Ajoutez vos exercices au fur et à mesure.</div>
          </div>
        )}
        {w.exercises.map((e) => {
          const url = exMap.get(e.exerciseId)?.youtubeUrl;
          return (
            <ExerciseCard
              key={e.id}
              we={e}
              ctx={ctx[e.exerciseId]}
              selectedSetId={sel}
              increment={e.unit === 'kg' ? settings.incrementKg : settings.incrementLb}
              onSelect={(id) => setSelected(id)}
              onSetChange={(setId, patch) => changeSet(e.id, setId, patch)}
              onToggleDone={(setId) => toggleDone(e.id, setId)}
              onSetMenu={(setId) => setSetMenu({ exId: e.id, setId })}
              onDeleteSet={(setId) => deleteSet(e.id, setId)}
              onAddSet={() =>
                updateEx(e.id, (x) => {
                  const s = makeExtraSet(x, false);
                  if (mode === 'edit') s.done = s.reps !== null;
                  setSelected(s.id);
                  return { ...x, sets: [...x.sets, s] };
                })
              }
              onMenu={() => setExMenu(e.id)}
              onVideo={url ? () => openVideo(url) : undefined}
              onHistory={() => setHistoryFor(e)}
              onUnskip={() => updateEx(e.id, (x) => ({ ...x, skipped: false }))}
            />
          );
        })}

        <Button variant="secondary" block icon="plus" onClick={() => setPicker({})}>
          Ajouter un exercice
        </Button>
        {mode === 'live' && w.exercises.length > 0 && (
          <Button variant="success" size="lg" block icon="check" onClick={finish} disabled={finishing}>
            Terminer l’entraînement
          </Button>
        )}
        {mode === 'edit' && (
          <Button size="lg" block icon="check" onClick={saveEdit}>
            Enregistrer
          </Button>
        )}
      </div>

      {/* Sélecteur d'exercice (ajout / remplacement) */}
      <ExercisePicker
        open={!!picker}
        onClose={() => setPicker(null)}
        title={picker?.replaceExId ? 'Remplacer par…' : 'Ajouter un exercice'}
        replacing={picker?.replaceExId ? exMap.get(w.exercises.find((e) => e.id === picker.replaceExId)?.exerciseId ?? '') ?? null : null}
        onPick={(ex) => (picker?.replaceExId ? replace(picker.replaceExId, ex) : addExercise(ex))}
      />

      {/* Menu d'un exercice */}
      <ActionSheet
        open={!!menuEx}
        onClose={() => setExMenu(null)}
        title={menuEx?.name}
        actions={
          menuEx
            ? [
                { label: 'Voir la vidéo', icon: 'video', hidden: !exMap.get(menuEx.exerciseId)?.youtubeUrl, onClick: () => openVideo(exMap.get(menuEx.exerciseId)!.youtubeUrl!) },
                { label: 'Historique de l’exercice', icon: 'history', onClick: () => setHistoryFor(menuEx) },
                { label: 'Remplacer l’exercice', icon: 'swap', onClick: () => setPicker({ replaceExId: menuEx.id }) },
                { label: 'Ajouter une série d’échauffement', icon: 'flame', hidden: menuEx.skipped, onClick: () => updateEx(menuEx.id, insertWarmup) },
                {
                  label: menuEx.skipped ? 'Ne plus ignorer' : 'Ignorer cet exercice',
                  icon: 'skip',
                  onClick: () => updateEx(menuEx.id, (x) => ({ ...x, skipped: !x.skipped })),
                },
                { label: 'Réorganiser les exercices', icon: 'reorder', hidden: w.exercises.length < 2, onClick: () => setReorder(true) },
                {
                  label: 'Retirer de la séance',
                  icon: 'trash',
                  danger: true,
                  onClick: async () => {
                    const hasDone = menuEx.sets.some((s) => s.done);
                    if (hasDone && !(await confirm({ title: 'Retirer l’exercice ?', message: 'Les séries déjà validées de cet exercice seront supprimées de cette séance.', confirmLabel: 'Retirer', destructive: true }))) return;
                    update((x) => ({ ...x, exercises: x.exercises.filter((e) => e.id !== menuEx.id) }));
                  },
                },
              ]
            : []
        }
      />

      {/* Menu d'une série */}
      <ActionSheet
        open={!!setMenuSet}
        onClose={() => setSetMenu(null)}
        title={setMenuSet ? (setMenuSet.warmup ? 'Série d’échauffement' : 'Série de travail') : ''}
        actions={
          setMenu && setMenuSet
            ? [
                {
                  label: 'Dupliquer la série',
                  icon: 'copy',
                  onClick: () =>
                    updateEx(setMenu.exId, (x) => {
                      const i = x.sets.findIndex((s) => s.id === setMenu.setId);
                      const copy = { ...x.sets[i], id: uid(), done: mode === 'edit' && x.sets[i].done };
                      const sets = [...x.sets];
                      sets.splice(i + 1, 0, copy);
                      return { ...x, sets };
                    }),
                },
                {
                  label: setMenuSet.warmup ? 'Marquer comme série de travail' : 'Marquer comme échauffement',
                  icon: 'flame',
                  onClick: () => changeSet(setMenu.exId, setMenu.setId, { warmup: !setMenuSet.warmup }),
                },
                {
                  label: 'Supprimer la série',
                  icon: 'trash',
                  danger: true,
                  onClick: () => updateEx(setMenu.exId, (x) => ({ ...x, sets: x.sets.filter((s) => s.id !== setMenu.setId) })),
                },
              ]
            : []
        }
      />

      {/* Menu de la séance */}
      <ActionSheet
        open={mainMenu}
        onClose={() => setMainMenu(false)}
        title={w.name}
        actions={[
          {
            label: 'Renommer la séance',
            icon: 'edit',
            onClick: async () => {
              const name = await prompt({ title: 'Nom de la séance', initial: w.name, confirmLabel: 'Renommer' });
              if (name) update((x) => ({ ...x, name }));
            },
          },
          { label: 'Réorganiser les exercices', icon: 'reorder', hidden: w.exercises.length < 2, onClick: () => setReorder(true) },
          { label: 'Ajouter un exercice', icon: 'plus', onClick: () => setPicker({}) },
          { label: 'Abandonner la séance', icon: 'trash', danger: true, hidden: mode !== 'live', onClick: discard },
        ]}
      />

      {/* Réorganisation */}
      <Sheet open={reorder} onClose={() => setReorder(false)} title="Ordre des exercices">
        <div className="px-4 pb-6">
          <SortableList
            items={w.exercises}
            onReorder={(items) => update((x) => ({ ...x, exercises: items }))}
            className="divide-y divide-line overflow-hidden rounded-2xl bg-card"
            renderItem={(e, handle) => (
              <div className="flex items-center bg-card pr-4">
                {handle}
                <span className={`min-w-0 flex-1 truncate py-3 text-[17px] ${e.skipped ? 'text-muted line-through' : ''}`}>{e.name}</span>
                <span className="text-[14px] text-muted tnum">
                  {e.sets.filter((s) => s.done).length}/{e.sets.length}
                </span>
              </div>
            )}
          />
          <Button block className="mt-4" onClick={() => setReorder(false)}>
            OK
          </Button>
        </div>
      </Sheet>

      {historyFor && (
        <ExerciseHistorySheet
          open
          onClose={() => setHistoryFor(null)}
          exerciseId={historyFor.exerciseId}
          name={historyFor.name}
          unit={historyFor.unit}
          type={historyFor.type}
          excludeId={w.id}
        />
      )}

    </div>
  );
}
