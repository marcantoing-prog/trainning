import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Sheet } from '../../components/Sheet';
import { Button, TextInput, Toggle, cx } from '../../components/ui';
import { db } from '../../data/db';
import type { Workout } from '../../models/types';
import { describeTemplateChanges, templateExercisesFromWorkout } from '../../logic/workout';
import { applyWorkoutToTemplate, createProgram, finishWorkout, saveWorkoutAsTemplate } from '../../data/repo';
import { fmtNum } from '../../logic/units';
import { workoutVolume } from '../../logic/stats';
import type { WeightUnit } from '../../models/types';

/**
 * Fin de séance : résumé, puis (facultatif) report des changements dans le
 * programme, ou enregistrement d'un entraînement libre comme séance-modèle.
 * Rien n'est modifié dans le programme sans action explicite.
 */
export function FinishSheet({
  open,
  onClose,
  workout,
  unit,
  onFinished,
  onDiscard,
  flush,
}: {
  open: boolean;
  onClose: () => void;
  workout: Workout;
  unit: WeightUnit;
  onFinished: (id: string) => void;
  onDiscard: () => void;
  /** Attend la fin des écritures en attente avant de clôturer */
  flush: () => Promise<void>;
}) {
  const template = useLiveQuery(async () => (workout.templateId ? (await db.templates.get(workout.templateId)) ?? null : null), [workout.templateId, open]);
  const programs = useLiveQuery(async () => (await db.programs.toArray()).filter((p) => !p.archived).sort((a, b) => a.order - b.order), [open]);

  const [applyChanges, setApplyChanges] = useState(false);
  const [saveTemplate, setSaveTemplate] = useState(false);
  const [programId, setProgramId] = useState<string>('__new');
  const [newProgramName, setNewProgramName] = useState('Mes séances');
  const [templateName, setTemplateName] = useState(workout.name);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (programs?.length && programId === '__new') setProgramId(programs[0].id);
  }, [programs, programId]);

  const done = workout.exercises.reduce((a, e) => a + (e.skipped ? 0 : e.sets.filter((s) => s.done).length), 0);
  const notDone = workout.exercises.reduce((a, e) => a + (e.skipped ? 0 : e.sets.filter((s) => !s.done).length), 0);
  const exDone = workout.exercises.filter((e) => !e.skipped && e.sets.some((s) => s.done)).length;
  const volume = workoutVolume(workout, unit);

  const changes = useMemo(() => {
    if (!template) return [];
    const names = new Map(workout.exercises.map((e) => [e.exerciseId, e.name]));
    return describeTemplateChanges(template.exercises, templateExercisesFromWorkout(workout, template.exercises), names);
  }, [template, workout]);

  const finish = async () => {
    setBusy(true);
    try {
      await flush();
      if (template && applyChanges && changes.length) await applyWorkoutToTemplate(workout, template.id);
      if (!workout.templateId && saveTemplate) {
        const pid = programId === '__new' ? await createProgram(newProgramName) : programId;
        await saveWorkoutAsTemplate(workout, pid, templateName);
      }
      const saved = await finishWorkout(workout);
      onFinished(saved.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Terminer la séance">
      <div className="space-y-3 px-4 pb-6">
        <div className="grid grid-cols-3 gap-2">
          <Mini label="Exercices" value={exDone} />
          <Mini label="Séries" value={done} />
          <Mini label={`Volume (${unit})`} value={fmtNum(volume, 0)} />
        </div>

        {done === 0 ? (
          <div className="rounded-2xl bg-card p-4 text-[15px] text-muted">Aucune série validée : il n’y a rien à enregistrer.</div>
        ) : (
          notDone > 0 && (
            <div className="rounded-2xl bg-card p-4 text-[15px] text-muted">
              {notDone} série{notDone > 1 ? 's' : ''} non validée{notDone > 1 ? 's' : ''} ne {notDone > 1 ? 'seront' : 'sera'} pas enregistrée{notDone > 1 ? 's' : ''}.
            </div>
          )
        )}

        {done > 0 && template && changes.length > 0 && (
          <div className="rounded-2xl bg-card p-4">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-[16px] font-medium">Mettre à jour le programme</div>
                <div className="text-[13px] text-muted">Reporter ces changements dans « {template.name} »</div>
              </div>
              <Toggle checked={applyChanges} onChange={setApplyChanges} label="Mettre à jour le programme" />
            </div>
            <ul className="mt-2 space-y-0.5 text-[14px] text-muted">
              {changes.slice(0, 8).map((c) => (
                <li key={c}>• {c}</li>
              ))}
            </ul>
          </div>
        )}

        {done > 0 && !workout.templateId && (
          <div className="rounded-2xl bg-card p-4">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-[16px] font-medium">Enregistrer comme modèle</div>
                <div className="text-[13px] text-muted">Pour refaire cette séance plus tard</div>
              </div>
              <Toggle checked={saveTemplate} onChange={setSaveTemplate} label="Enregistrer comme modèle" />
            </div>
            {saveTemplate && (
              <div className="mt-3 space-y-2">
                <TextInput label="Nom de la séance" value={templateName} onChange={(e) => setTemplateName(e.target.value)} />
                <label className="block">
                  <span className="mb-1 block px-1 text-[13px] font-medium text-muted">Programme</span>
                  <select className="h-12 w-full rounded-xl bg-fill px-3.5 text-[17px] outline-none" value={programId} onChange={(e) => setProgramId(e.target.value)}>
                    {(programs ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                    <option value="__new">Nouveau programme…</option>
                  </select>
                </label>
                {programId === '__new' && <TextInput label="Nom du nouveau programme" value={newProgramName} onChange={(e) => setNewProgramName(e.target.value)} />}
              </div>
            )}
          </div>
        )}

        {done > 0 ? (
          <Button block size="lg" variant="success" icon="check" disabled={busy || template === undefined} onClick={finish}>
            Enregistrer la séance
          </Button>
        ) : (
          <Button block size="lg" variant="danger" onClick={onDiscard}>
            Abandonner la séance
          </Button>
        )}
        <Button block variant="secondary" onClick={onClose}>
          Continuer la séance
        </Button>
      </div>
    </Sheet>
  );
}

function Mini({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className={cx('rounded-2xl bg-card px-3 py-2.5')}>
      <div className="text-[12px] text-muted">{label}</div>
      <div className="text-[20px] font-semibold tnum">{value}</div>
    </div>
  );
}
