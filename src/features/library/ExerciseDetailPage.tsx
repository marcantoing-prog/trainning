import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { Button, Empty, Header, HeaderButton, List, Page, Row, Section } from '../../components/ui';
import { ActionSheet } from '../../components/Sheet';
import { useDialogs } from '../../components/Dialogs';
import { EQUIPMENT_LABELS, MUSCLE_LABELS, TYPE_LABELS } from '../../models/labels';
import { ExerciseForm } from './ExerciseForm';
import { createVariant, deleteOrArchiveExercise, exerciseUsage, updateExercise } from '../../data/repo';

export function openVideo(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function ExerciseDetailPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const { confirm, prompt, toast } = useDialogs();
  const ex = useLiveQuery(async () => (await db.exercises.get(id)) ?? null, [id]);
  const parent = useLiveQuery(async () => (ex?.variantOf ? db.exercises.get(ex.variantOf) : undefined), [ex?.variantOf]);
  const variants = useLiveQuery(() => db.exercises.where('variantOf').equals(ex?.variantOf ?? id).toArray(), [id, ex?.variantOf]);
  const usage = useLiveQuery(() => exerciseUsage(id), [id]);
  const [editing, setEditing] = useState(false);
  const [menu, setMenu] = useState(false);

  if (ex === undefined) return <Page />;
  if (ex === null) return <Page><Header title="Exercice" back /><Empty title="Exercice introuvable" /></Page>;

  const siblings = (variants ?? []).filter((v) => v.id !== ex.id);

  const addVariant = async () => {
    const name = await prompt({ title: 'Nouvelle variante', message: 'Ex. « Développé couché — machine Hammer ». L’historique de chaque variante est suivi séparément.', initial: `${ex.name} — `, confirmLabel: 'Créer' });
    if (!name) return;
    const vid = await createVariant(ex.id, name);
    nav(`/exercices/${vid}`);
  };

  const remove = async () => {
    const used = usage && (usage.workouts > 0 || usage.templates > 0);
    const ok = await confirm({
      title: used ? 'Archiver cet exercice ?' : 'Supprimer cet exercice ?',
      message: used
        ? 'Il est utilisé dans votre historique ou vos programmes : il sera archivé (masqué de la bibliothèque) et son historique conservé.'
        : 'Cet exercice n’a jamais été utilisé. Il sera supprimé définitivement.',
      confirmLabel: used ? 'Archiver' : 'Supprimer',
      destructive: true,
    });
    if (!ok) return;
    const r = await deleteOrArchiveExercise(ex.id);
    toast(r === 'deleted' ? 'Exercice supprimé' : 'Exercice archivé');
    nav(-1);
  };

  return (
    <Page>
      <Header title={ex.name} subtitle={ex.archived ? 'Archivé' : undefined} back right={<HeaderButton icon="more" label="Options" onClick={() => setMenu(true)} />} />

      <div className="mx-4 mt-2 flex gap-2">
        {ex.youtubeUrl ? (
          <Button icon="video" block onClick={() => openVideo(ex.youtubeUrl!)}>
            Voir la vidéo
          </Button>
        ) : (
          <Button icon="video" variant="secondary" block onClick={() => setEditing(true)}>
            Lien vidéo
          </Button>
        )}
        <Button icon="chart" variant="secondary" block onClick={() => nav(`/progression/exercice/${ex.id}`)}>
          Progression
        </Button>
      </div>

      <Section title="Détails">
        <List>
          <Row title="Muscle principal" value={MUSCLE_LABELS[ex.primaryMuscle]} />
          <Row title="Secondaires" value={ex.secondaryMuscles.length ? ex.secondaryMuscles.map((m) => MUSCLE_LABELS[m]).join(', ') : '—'} />
          <Row title="Équipement" value={EQUIPMENT_LABELS[ex.equipment]} />
          <Row title="Type" value={TYPE_LABELS[ex.type]} />
          <Row title="Unité" value={ex.unit} />
          <Row title="Utilisation" value={usage ? `${usage.workouts} séance${usage.workouts > 1 ? 's' : ''}` : '…'} />
        </List>
      </Section>

      <Section title="Variantes" footer="Une variante a son propre historique : utile quand deux machines ne sont pas comparables.">
        <List>
          {parent && <Row title={parent.name} subtitle="Exercice d’origine" onClick={() => nav(`/exercices/${parent.id}`)} />}
          {siblings.map((v) => (
            <Row key={v.id} title={v.name} subtitle={v.archived ? 'Archivée' : undefined} onClick={() => nav(`/exercices/${v.id}`)} />
          ))}
          <Row title="Créer une variante" icon="layers" onClick={addVariant} chevron={false} className="text-accent" />
        </List>
      </Section>

      <ExerciseForm open={editing} onClose={() => setEditing(false)} exercise={ex} />
      <ActionSheet
        open={menu}
        onClose={() => setMenu(false)}
        title={ex.name}
        actions={[
          { label: 'Modifier', icon: 'edit', onClick: () => setEditing(true) },
          { label: 'Créer une variante', icon: 'layers', onClick: addVariant },
          {
            label: 'Restaurer',
            icon: 'archive',
            hidden: !ex.archived,
            onClick: async () => {
              await updateExercise(ex.id, { archived: false });
              toast('Exercice restauré');
            },
          },
          { label: ex.archived ? 'Supprimer' : 'Supprimer ou archiver', icon: 'trash', danger: true, onClick: remove },
        ]}
      />
    </Page>
  );
}
