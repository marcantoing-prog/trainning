import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { Button, Empty, Header, HeaderButton, List, Page, Row, Section } from '../../components/ui';
import { useDialogs } from '../../components/Dialogs';
import { useSettings } from '../../hooks/useData';
import { createExampleProgram, createProgram } from '../../data/repo';

export function ProgramsPage() {
  const nav = useNavigate();
  const { prompt } = useDialogs();
  const settings = useSettings();
  const [showArchived, setShowArchived] = useState(false);
  const data = useLiveQuery(async () => {
    const programs = (await db.programs.toArray()).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
    const templates = await db.templates.toArray();
    const counts = new Map<string, number>();
    for (const t of templates) counts.set(t.programId, (counts.get(t.programId) ?? 0) + 1);
    return { programs, counts };
  }, []);

  const create = async () => {
    const name = await prompt({ title: 'Nouveau programme', placeholder: 'Ex. Musculation 4 jours', confirmLabel: 'Créer' });
    if (!name) return;
    const id = await createProgram(name);
    nav(`/programmes/${id}`);
  };

  const active = data?.programs.filter((p) => !p.archived) ?? [];
  const archived = data?.programs.filter((p) => p.archived) ?? [];

  return (
    <Page>
      <Header title="Programmes" right={<HeaderButton icon="plus" label="Nouveau programme" onClick={create} />} />
      {data && active.length === 0 && archived.length === 0 ? (
        <Empty
          icon="programs"
          title="Aucun programme"
          text="Créez votre programme et ses séances, ou partez du programme d’exemple « Musculation 4 jours »."
          action={
            <div className="flex w-64 flex-col gap-2">
              <Button icon="plus" onClick={create}>
                Créer un programme
              </Button>
              <Button
                variant="secondary"
                onClick={async () => {
                  const id = await createExampleProgram();
                  nav(`/programmes/${id}`);
                }}
              >
                Utiliser l’exemple
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <Section>
            <List>
              {active.map((p) => (
                <Row
                  key={p.id}
                  title={p.name}
                  subtitle={`${data?.counts.get(p.id) ?? 0} séance${(data?.counts.get(p.id) ?? 0) > 1 ? 's' : ''}${settings.activeProgramId === p.id ? ' · programme actif' : ''}`}
                  icon={settings.activeProgramId === p.id ? 'check' : 'programs'}
                  iconClass={settings.activeProgramId === p.id ? 'bg-accent text-accent-fg' : 'bg-fill text-muted'}
                  onClick={() => nav(`/programmes/${p.id}`)}
                />
              ))}
            </List>
          </Section>
          <Section>
            <List>
              <Row title="Bibliothèque d’exercices" icon="dumbbell" iconClass="bg-fill text-muted" onClick={() => nav('/exercices')} />
            </List>
          </Section>
          {archived.length > 0 && (
            <Section title={<button onClick={() => setShowArchived((v) => !v)}>Archivés ({archived.length}) {showArchived ? '▾' : '▸'}</button>}>
              {showArchived && (
                <List>
                  {archived.map((p) => (
                    <Row key={p.id} title={p.name} subtitle="Archivé" icon="archive" iconClass="bg-fill text-muted" onClick={() => nav(`/programmes/${p.id}`)} />
                  ))}
                </List>
              )}
            </Section>
          )}
        </>
      )}
    </Page>
  );
}
