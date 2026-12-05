import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { useActiveWorkout, useSettings } from '../../hooks/useData';
import { Header, List, Page, Row, Section } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { WorkoutEditor } from './WorkoutEditor';
import { useStartWorkout } from './useStartWorkout';
import { fmtRelativeDay } from '../../logic/dates';
import type { Workout } from '../../models/types';

/** Onglet Entraînement : séance en cours, ou choix de la séance du jour. */
export function WorkoutPage() {
  const active = useActiveWorkout();
  if (active === undefined) return <Page />;
  if (active) return <WorkoutEditor key={active.id} initial={active} mode="live" />;
  return <ChooseWorkout />;
}

function ChooseWorkout() {
  const nav = useNavigate();
  const settings = useSettings();
  const start = useStartWorkout();
  const [showOthers, setShowOthers] = useState(false);

  const data = useLiveQuery(async () => {
    const programs = (await db.programs.toArray()).filter((p) => !p.archived).sort((a, b) => a.order - b.order);
    const templates = (await db.templates.toArray()).sort((a, b) => a.order - b.order);
    const completed = await db.workouts.where('status').equals('completed').reverse().sortBy('date');
    const lastByTemplate = new Map<string, number>();
    for (const w of completed) if (w.templateId && !lastByTemplate.has(w.templateId)) lastByTemplate.set(w.templateId, w.date);
    return { programs, templates, lastByTemplate, recent: completed.slice(0, 3) as Workout[] };
  }, []);

  if (!data) return <Page />;
  const activeProgram = data.programs.find((p) => p.id === settings.activeProgramId) ?? null;
  const others = data.programs.filter((p) => p.id !== activeProgram?.id);
  const tplOf = (pid: string) => data.templates.filter((t) => t.programId === pid);

  return (
    <Page>
      <Header title="Entraînement" subtitle="Choisissez votre séance du jour" />

      {activeProgram ? (
        <Section title={activeProgram.name}>
          {tplOf(activeProgram.id).length === 0 ? (
            <List>
              <Row title="Ajouter des séances à ce programme" icon="plus" onClick={() => nav(`/programmes/${activeProgram.id}`)} />
            </List>
          ) : (
            <div className="space-y-2">
              {tplOf(activeProgram.id).map((t) => (
                <button
                  key={t.id}
                  disabled={t.exercises.length === 0}
                  onClick={() => start.fromTemplate(t.id)}
                  className="press flex w-full items-center gap-3 rounded-2xl bg-card px-4 py-3.5 text-left disabled:opacity-50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[17px] font-semibold">{t.name}</div>
                    <div className="truncate text-[14px] text-muted">
                      {t.exercises.length} exercice{t.exercises.length > 1 ? 's' : ''}
                      {data.lastByTemplate.has(t.id) ? ` · faite ${fmtRelativeDay(data.lastByTemplate.get(t.id)!)}` : ''}
                    </div>
                  </div>
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-accent-fg">
                    <Icon name="play" size={18} />
                  </span>
                </button>
              ))}
            </div>
          )}
        </Section>
      ) : (
        <Section title="Programme actif">
          <List>
            <Row title="Choisir ou créer un programme" icon="programs" onClick={() => nav('/programmes')} />
          </List>
        </Section>
      )}

      <Section>
        <List>
          <Row title="Entraînement libre" subtitle="Ajouter les exercices au fur et à mesure" icon="plus" onClick={() => start.free()} />
        </List>
      </Section>

      {data.recent.length > 0 && (
        <Section title="Refaire une séance récente">
          <List>
            {data.recent.map((w) => (
              <Row key={w.id} title={w.name} subtitle={fmtRelativeDay(w.date)} icon="repeat" iconClass="bg-fill text-muted" onClick={() => start.fromWorkout(w.id)} />
            ))}
          </List>
        </Section>
      )}

      {others.some((p) => tplOf(p.id).length > 0) && (
        <Section title={<button onClick={() => setShowOthers((v) => !v)}>Autres programmes {showOthers ? '▾' : '▸'}</button>}>
          {showOthers &&
            others.map((p) =>
              tplOf(p.id).length ? (
                <div key={p.id} className="mb-3">
                  <div className="mb-1 px-1 text-[14px] font-medium text-muted">{p.name}</div>
                  <List>
                    {tplOf(p.id).map((t) => (
                      <Row key={t.id} title={t.name} subtitle={`${t.exercises.length} exercices`} onClick={() => start.fromTemplate(t.id)} />
                    ))}
                  </List>
                </div>
              ) : null,
            )}
        </Section>
      )}
    </Page>
  );
}
