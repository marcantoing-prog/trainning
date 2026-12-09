import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { Button, Empty, Header, HeaderButton, Page, Section, Stat, TextInput } from '../../components/ui';
import { ActionSheet, Sheet } from '../../components/Sheet';
import { useDialogs } from '../../components/Dialogs';
import { Icon } from '../../components/Icon';
import { useSettings } from '../../hooks/useData';
import { countedSets, exerciseSessions, isRecordSet, priorBest, workoutSetCount, workoutVolume } from '../../logic/stats';
import { fmtLongDate, fmtTime } from '../../logic/dates';
import { fmtNum } from '../../logic/units';
import { applyWorkoutToTemplate, createProgram, deleteWorkout, saveWorkoutAsTemplate, workoutsWithExercise } from '../../data/repo';
import { describeTemplateChanges, templateExercisesFromWorkout } from '../../logic/workout';
import { useStartWorkout } from '../workout/useStartWorkout';
import { weightFieldLabel } from '../../models/labels';
import { WorkoutEditor } from '../workout/WorkoutEditor';
import type { Workout } from '../../models/types';

export function WorkoutDetailPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const settings = useSettings();
  const { confirm, toast } = useDialogs();
  const start = useStartWorkout();
  const [menu, setMenu] = useState(false);
  const [saveTpl, setSaveTpl] = useState(false);
  const w = useLiveQuery(async () => (await db.workouts.get(id)) ?? null, [id]);

  // Records : comparaison avec les séances antérieures uniquement
  const records = useLiveQuery(async () => {
    if (!w) return new Set<string>();
    const out = new Set<string>();
    for (const e of w.exercises) {
      const prior = (await workoutsWithExercise(e.exerciseId)).filter((x) => x.id !== w.id && x.date < w.date);
      const best = priorBest(exerciseSessions(prior, e.exerciseId, e.unit), e.type);
      for (const s of countedSets(e.sets)) if (isRecordSet(s.weight, s.reps, e.type, best)) out.add(s.id);
    }
    return out;
  }, [w]);

  if (w === undefined) return <Page />;
  if (w === null)
    return (
      <Page>
        <Header title="Séance" back="/historique" />
        <Empty title="Séance introuvable" />
      </Page>
    );
  if (w.status === 'active') return <Navigate to="/entrainement" replace />;

  const unit = settings.defaultUnit;

  return (
    <Page>
      <Header
        title={w.name}
        subtitle={`${fmtLongDate(w.date)} · ${fmtTime(w.date)}${w.programName ? ` · ${w.programName}` : ''}`}
        back
        right={<HeaderButton icon="more" label="Options" onClick={() => setMenu(true)} />}
      />

      <div className="mx-4 mt-2 grid grid-cols-3 gap-2">
        <Stat label="Exercices" value={w.exercises.length} />
        <Stat label="Séries" value={workoutSetCount(w)} />
        <Stat label={`Volume ${unit}`} value={fmtNum(workoutVolume(w, unit), 0)} />
      </div>

      <div className="mx-4 mt-3 grid grid-cols-2 gap-2">
        <Button variant="secondary" icon="edit" onClick={() => nav(`/historique/${w.id}/modifier`)}>
          Modifier
        </Button>
        <Button variant="secondary" icon="repeat" onClick={() => start.fromWorkout(w.id)}>
          Refaire
        </Button>
      </div>

      {w.exercises.length === 0 && <Empty title="Aucun exercice enregistré" text="Touchez « Modifier » pour ajouter des exercices." />}

      {w.exercises.map((e) => {
        let n = 0;
        const sets = e.sets.filter((s) => s.done);
        return (
          <Section key={e.id} title={null}>
            <div className="rounded-2xl bg-card px-4 py-3">
              <button className="flex w-full items-center text-left" onClick={() => nav(`/progression/exercice/${e.exerciseId}`)}>
                <span className="min-w-0 flex-1 truncate text-[17px] font-semibold">{e.name}</span>
                <Icon name="chart" size={18} className="text-muted" />
              </button>
              <div className="mt-2 grid grid-cols-[56px_1fr_1fr] gap-y-1 text-[15px] tnum">
                <span className="text-[12px] font-semibold text-muted uppercase">Série</span>
                <span className="text-[12px] font-semibold text-muted uppercase">
                  {weightFieldLabel(e.type)} ({e.unit})
                </span>
                <span className="text-[12px] font-semibold text-muted uppercase">Rép.</span>
                {sets.map((s) => {
                  if (!s.warmup) n++;
                  return (
                    <div key={s.id} className="contents">
                      <span className={s.warmup ? 'font-semibold text-accent' : 'font-semibold'}>{s.warmup ? 'É' : n}</span>
                      <span>{s.weight === null ? '—' : fmtNum(s.weight)}</span>
                      <span className="flex items-center gap-1">
                        {s.reps ?? '—'}
                        {records?.has(s.id) && (
                          <span className="inline-flex items-center gap-0.5 text-[12px] font-medium text-accent">
                            <Icon name="star" size={13} /> record
                          </span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </Section>
        );
      })}

      <ActionSheet
        open={menu}
        onClose={() => setMenu(false)}
        title={w.name}
        actions={[
          { label: 'Modifier', icon: 'edit', onClick: () => nav(`/historique/${w.id}/modifier`) },
          { label: 'Refaire cette séance', icon: 'repeat', onClick: () => start.fromWorkout(w.id) },
          { label: 'Enregistrer comme séance-modèle', icon: 'copy', onClick: () => setSaveTpl(true) },
          {
            // Uniquement sur demande explicite : terminer une séance ne modifie jamais le programme.
            label: 'Reporter dans la séance-modèle',
            icon: 'programs',
            hidden: !w.templateId,
            onClick: async () => {
              const t = w.templateId ? await db.templates.get(w.templateId) : undefined;
              if (!t) return toast('Séance-modèle introuvable');
              const names = new Map(w.exercises.map((e) => [e.exerciseId, e.name]));
              const changes = describeTemplateChanges(t.exercises, templateExercisesFromWorkout(w, t.exercises), names);
              if (!changes.length) return toast('Déjà identique à la séance-modèle');
              const ok = await confirm({
                title: `Mettre à jour « ${t.name} » ?`,
                message: (
                  <ul className="mt-1 space-y-0.5 text-left">
                    {changes.slice(0, 8).map((c) => (
                      <li key={c}>• {c}</li>
                    ))}
                  </ul>
                ),
                confirmLabel: 'Mettre à jour',
              });
              if (!ok) return;
              await applyWorkoutToTemplate(w, t.id);
              toast('Séance-modèle mise à jour');
            },
          },
          {
            label: 'Supprimer',
            icon: 'trash',
            danger: true,
            onClick: async () => {
              const ok = await confirm({ title: 'Supprimer cette séance ?', message: 'Elle sera retirée définitivement de votre historique et de vos statistiques.', confirmLabel: 'Supprimer', destructive: true });
              if (!ok) return;
              await deleteWorkout(w.id);
              toast('Séance supprimée');
              nav('/historique', { replace: true });
            },
          },
        ]}
      />
      <SaveTemplateSheet open={saveTpl} onClose={() => setSaveTpl(false)} workout={w} />
    </Page>
  );
}

function SaveTemplateSheet({ open, onClose, workout }: { open: boolean; onClose: () => void; workout: Workout }) {
  const { toast } = useDialogs();
  const programs = useLiveQuery(async () => (await db.programs.toArray()).filter((p) => !p.archived), [open]);
  const [programId, setProgramId] = useState('');
  const [name, setName] = useState(workout.name);
  const [newName, setNewName] = useState('Mes séances');
  const pid = programId || programs?.[0]?.id || '__new';
  return (
    <Sheet open={open} onClose={onClose} title="Enregistrer comme modèle">
      <div className="space-y-3 px-4 pb-6">
        <TextInput label="Nom de la séance" value={name} onChange={(e) => setName(e.target.value)} />
        <label className="block">
          <span className="mb-1 block px-1 text-[13px] font-medium text-muted">Programme</span>
          <select className="h-12 w-full rounded-xl bg-fill px-3.5 text-[17px] outline-none" value={pid} onChange={(e) => setProgramId(e.target.value)}>
            {(programs ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
            <option value="__new">Nouveau programme…</option>
          </select>
        </label>
        {pid === '__new' && <TextInput label="Nom du nouveau programme" value={newName} onChange={(e) => setNewName(e.target.value)} />}
        <Button
          block
          size="lg"
          disabled={!name.trim()}
          onClick={async () => {
            const target = pid === '__new' ? await createProgram(newName) : pid;
            await saveWorkoutAsTemplate(workout, target, name);
            toast('Séance-modèle enregistrée');
            onClose();
          }}
        >
          Enregistrer
        </Button>
      </div>
    </Sheet>
  );
}

/** Modification d'une séance passée (ou saisie manuelle). */
export function WorkoutEditPage() {
  const { id = '' } = useParams();
  const w = useLiveQuery(async () => (await db.workouts.get(id)) ?? null, [id]);
  const [initial, setInitial] = useState<Workout | null>(null);
  if (w && !initial) setInitial(w);
  if (w === undefined) return <Page />;
  if (w === null && !initial)
    return (
      <Page>
        <Header title="Séance" back="/historique" />
        <Empty title="Séance introuvable" />
      </Page>
    );
  return initial ? <WorkoutEditor key={initial.id} initial={initial} mode="edit" /> : <Page />;
}
