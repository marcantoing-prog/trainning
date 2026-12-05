import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { Button, Empty, Header, HeaderButton, Page, Section } from '../../components/ui';
import { ActionSheet } from '../../components/Sheet';
import { useDialogs } from '../../components/Dialogs';
import { SortableList } from '../../components/SortableList';
import { Icon } from '../../components/Icon';
import { useSettings } from '../../hooks/useData';
import { useOptimistic } from '../../hooks/useOptimistic';
import {
  createTemplate,
  deleteProgram,
  duplicateProgram,
  reorderTemplates,
  setActiveProgram,
  updateProgram,
} from '../../data/repo';
import { useStartWorkout } from '../workout/useStartWorkout';
import type { WorkoutTemplate } from '../../models/types';

export function ProgramDetailPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const { prompt, confirm, toast } = useDialogs();
  const settings = useSettings();
  const start = useStartWorkout();
  const program = useLiveQuery(async () => (await db.programs.get(id)) ?? null, [id]);
  const templates = useLiveQuery(() => db.templates.where('programId').equals(id).sortBy('order'), [id]);
  const [menu, setMenu] = useState(false);
  const [ordered, setOrder] = useOptimistic<WorkoutTemplate[]>(templates);

  if (program === undefined) return <Page />;
  if (program === null)
    return (
      <Page>
        <Header title="Programme" back />
        <Empty title="Programme introuvable" />
      </Page>
    );

  const isActive = settings.activeProgramId === program.id;
  const list = ordered ?? [];

  const addDay = async () => {
    const name = await prompt({ title: 'Nouvelle séance', placeholder: `Ex. Jour ${list.length + 1} : Jambes`, confirmLabel: 'Créer' });
    if (!name) return;
    const tid = await createTemplate(program.id, name);
    nav(`/programmes/${program.id}/seances/${tid}`);
  };

  return (
    <Page>
      <Header
        title={program.name}
        subtitle={isActive ? 'Programme actif' : program.archived ? 'Archivé' : undefined}
        back="/programmes"
        right={<HeaderButton icon="more" label="Options" onClick={() => setMenu(true)} />}
      />

      {!isActive && !program.archived && (
        <div className="mx-4 mt-2">
          <Button variant="secondary" block icon="check" onClick={() => setActiveProgram(program.id).then(() => toast('Programme actif'))}>
            Définir comme programme actif
          </Button>
        </div>
      )}

      <Section title="Séances" footer={list.length > 1 ? 'Maintenez ≡ pour réordonner.' : undefined}>
        {list.length === 0 ? (
          <div className="rounded-2xl bg-card px-4 py-6 text-center text-[15px] text-muted">Aucune séance. Ajoutez par exemple « Jour 1 : Pectoraux et triceps ».</div>
        ) : (
          <SortableList
            items={list}
            className="divide-y divide-line overflow-hidden rounded-2xl bg-card"
            onReorder={(items) => {
              setOrder(items.map((t, i) => ({ ...t, order: i })));
              void reorderTemplates(items.map((t) => t.id));
            }}
            renderItem={(t, handle) => (
              <div className="flex items-center bg-card pr-2">
                {handle}
                <button className="min-w-0 flex-1 py-3 text-left" onClick={() => nav(`/programmes/${program.id}/seances/${t.id}`)}>
                  <div className="truncate text-[17px]">{t.name}</div>
                  <div className="truncate text-[14px] text-muted">
                    {t.exercises.length} exercice{t.exercises.length > 1 ? 's' : ''}
                  </div>
                </button>
                {t.exercises.length > 0 && !program.archived && (
                  <button
                    aria-label={`Commencer ${t.name}`}
                    className="press flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-accent"
                    onClick={() => start.fromTemplate(t.id)}
                  >
                    <Icon name="play" size={16} />
                  </button>
                )}
              </div>
            )}
          />
        )}
        <Button variant="ghost" icon="plus" className="mt-2 w-full" onClick={addDay}>
          Ajouter une séance
        </Button>
      </Section>

      <ActionSheet
        open={menu}
        onClose={() => setMenu(false)}
        title={program.name}
        actions={[
          {
            label: 'Renommer',
            icon: 'edit',
            onClick: async () => {
              const name = await prompt({ title: 'Renommer le programme', initial: program.name, confirmLabel: 'Renommer' });
              if (name) await updateProgram(program.id, { name });
            },
          },
          {
            label: 'Dupliquer',
            icon: 'copy',
            onClick: async () => {
              const nid = await duplicateProgram(program.id);
              toast('Programme dupliqué');
              nav(`/programmes/${nid}`, { replace: true });
            },
          },
          {
            label: isActive ? 'Ne plus utiliser comme programme actif' : 'Définir comme actif',
            icon: 'check',
            hidden: program.archived,
            onClick: () => setActiveProgram(isActive ? null : program.id),
          },
          {
            label: program.archived ? 'Désarchiver' : 'Archiver',
            icon: 'archive',
            onClick: async () => {
              await updateProgram(program.id, { archived: !program.archived });
              toast(program.archived ? 'Programme désarchivé' : 'Programme archivé');
            },
          },
          {
            label: 'Supprimer',
            icon: 'trash',
            danger: true,
            onClick: async () => {
              const ok = await confirm({
                title: 'Supprimer le programme ?',
                message: `« ${program.name} » et ses séances-modèles seront supprimés. Votre historique d’entraînement est conservé.`,
                confirmLabel: 'Supprimer',
                destructive: true,
              });
              if (!ok) return;
              await deleteProgram(program.id);
              toast('Programme supprimé');
              nav('/programmes', { replace: true });
            },
          },
        ]}
      />
    </Page>
  );
}
