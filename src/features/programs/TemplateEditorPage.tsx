import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { Button, Empty, Header, HeaderButton, Page, Section } from '../../components/ui';
import { ActionSheet, Sheet } from '../../components/Sheet';
import { useDialogs } from '../../components/Dialogs';
import { SortableList } from '../../components/SortableList';
import { Stepper } from '../../components/Stepper';
import { useExerciseMap } from '../../hooks/useData';
import { useOptimistic } from '../../hooks/useOptimistic';
import { deleteTemplate, duplicateTemplate, updateTemplate } from '../../data/repo';
import { ExercisePicker } from '../library/ExercisePicker';
import { useStartWorkout } from '../workout/useStartWorkout';
import { uid } from '../../logic/ids';
import { repsLabel } from '../../logic/workout';
import type { TemplateExercise } from '../../models/types';
import { MUSCLE_LABELS } from '../../models/labels';

export function TemplateEditorPage() {
  const { id: programId = '', tid = '' } = useParams();
  const nav = useNavigate();
  const { prompt, confirm, toast } = useDialogs();
  const start = useStartWorkout();
  const exMap = useExerciseMap();
  const template = useLiveQuery(async () => (await db.templates.get(tid)) ?? null, [tid]);
  const [items0, setLocal] = useOptimistic<TemplateExercise[]>(template?.exercises);
  const [picker, setPicker] = useState<{ replaceId?: string } | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);

  if (template === undefined) return <Page />;
  if (template === null)
    return (
      <Page>
        <Header title="Séance" back />
        <Empty title="Séance introuvable" />
      </Page>
    );

  const items = items0 ?? template.exercises;
  const save = (exercises: TemplateExercise[]) => {
    setLocal(exercises);
    void updateTemplate(template.id, { exercises });
  };
  const editing = items.find((e) => e.id === editId) ?? null;
  const patch = (rowId: string, p: Partial<TemplateExercise>) => save(items.map((e) => (e.id === rowId ? { ...e, ...p } : e)));

  return (
    <Page>
      <Header title={template.name} back={`/programmes/${programId}`} right={<HeaderButton icon="more" label="Options" onClick={() => setMenu(true)} />} />

      <Section title="Exercices" footer={items.length > 1 ? 'Maintenez ≡ pour réordonner. Touchez un exercice pour régler séries et répétitions.' : undefined}>
        {items.length === 0 ? (
          <div className="rounded-2xl bg-card px-4 py-6 text-center text-[15px] text-muted">Aucun exercice pour l’instant.</div>
        ) : (
          <SortableList
            items={items}
            onReorder={save}
            className="divide-y divide-line overflow-hidden rounded-2xl bg-card"
            renderItem={(row, handle) => {
              const ex = exMap.get(row.exerciseId);
              return (
                <div className="flex items-center bg-card pr-3">
                  {handle}
                  <button className="min-w-0 flex-1 py-3 text-left" onClick={() => setEditId(row.id)}>
                    <div className="truncate text-[17px]">{ex?.name ?? 'Exercice supprimé'}</div>
                    <div className="truncate text-[14px] text-muted">
                      {ex ? `${MUSCLE_LABELS[ex.primaryMuscle]} · ` : ''}
                      {row.sets} × {repsLabel(row.repsMin, row.repsMax)} rép.
                    </div>
                  </button>
                </div>
              );
            }}
          />
        )}
        <Button variant="ghost" icon="plus" className="mt-2 w-full" onClick={() => setPicker({})}>
          Ajouter un exercice
        </Button>
      </Section>

      {items.length > 0 && (
        <div className="mx-4 mt-4">
          <Button block size="lg" icon="play" onClick={() => start.fromTemplate(template.id)}>
            Commencer cette séance
          </Button>
        </div>
      )}

      <ExercisePicker
        open={!!picker}
        onClose={() => setPicker(null)}
        title={picker?.replaceId ? 'Remplacer l’exercice' : 'Ajouter un exercice'}
        replacing={picker?.replaceId ? exMap.get(items.find((i) => i.id === picker.replaceId)?.exerciseId ?? '') : null}
        onPick={(ex) => {
          if (picker?.replaceId) patch(picker.replaceId, { exerciseId: ex.id });
          else save([...items, { id: uid(), exerciseId: ex.id, sets: 3, repsMin: 8, repsMax: 12 }]);
        }}
      />

      <Sheet open={!!editing} onClose={() => setEditId(null)} title={editing ? exMap.get(editing.exerciseId)?.name ?? 'Exercice' : ''}>
        {editing && (
          <div className="space-y-3 px-4 pb-6">
            <div className="divide-y divide-line rounded-2xl bg-card px-4">
              <Stepper className="py-3" label="Séries" value={editing.sets} min={1} max={20} onChange={(v) => patch(editing.id, { sets: v })} />
              <Stepper
                className="py-3"
                label="Rép. minimum"
                value={editing.repsMin}
                min={1}
                max={100}
                onChange={(v) => patch(editing.id, { repsMin: v, repsMax: Math.max(v, editing.repsMax) })}
              />
              <Stepper
                className="py-3"
                label="Rép. maximum"
                value={editing.repsMax}
                min={1}
                max={100}
                onChange={(v) => patch(editing.id, { repsMax: v, repsMin: Math.min(v, editing.repsMin) })}
              />
            </div>
            <p className="px-1 text-[13px] text-muted">Pour un nombre fixe, mettez le même minimum et maximum. Objectif : {editing.sets} × {repsLabel(editing.repsMin, editing.repsMax)}.</p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                block
                icon="swap"
                onClick={() => {
                  setPicker({ replaceId: editing.id });
                  setEditId(null);
                }}
              >
                Remplacer
              </Button>
              <Button
                variant="danger"
                block
                icon="trash"
                onClick={() => {
                  save(items.filter((e) => e.id !== editing.id));
                  setEditId(null);
                }}
              >
                Retirer
              </Button>
            </div>
          </div>
        )}
      </Sheet>

      <ActionSheet
        open={menu}
        onClose={() => setMenu(false)}
        title={template.name}
        actions={[
          {
            label: 'Renommer',
            icon: 'edit',
            onClick: async () => {
              const name = await prompt({ title: 'Renommer la séance', initial: template.name, confirmLabel: 'Renommer' });
              if (name) await updateTemplate(template.id, { name });
            },
          },
          {
            label: 'Dupliquer',
            icon: 'copy',
            onClick: async () => {
              const nid = await duplicateTemplate(template.id);
              toast('Séance dupliquée');
              nav(`/programmes/${programId}/seances/${nid}`, { replace: true });
            },
          },
          {
            label: 'Supprimer',
            icon: 'trash',
            danger: true,
            onClick: async () => {
              const ok = await confirm({
                title: 'Supprimer cette séance ?',
                message: 'La séance-modèle sera supprimée du programme. Votre historique est conservé.',
                confirmLabel: 'Supprimer',
                destructive: true,
              });
              if (!ok) return;
              await deleteTemplate(template.id);
              nav(`/programmes/${programId}`, { replace: true });
            },
          },
        ]}
      />
    </Page>
  );
}
