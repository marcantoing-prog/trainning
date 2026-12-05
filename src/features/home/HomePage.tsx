import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { useActiveWorkout, useCompletedWorkouts, useSettings } from '../../hooks/useData';
import { Button, Card, Header, HeaderButton, List, Page, Row, Section, Stat } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { countInRange, workoutSetCount, workoutVolume } from '../../logic/stats';
import { fmtLongDate, fmtRelativeDay, startOfMonth, startOfWeek } from '../../logic/dates';
import { fmtNum } from '../../logic/units';
import { createExampleProgram } from '../../data/repo';

export function HomePage() {
  const nav = useNavigate();
  const settings = useSettings();
  const active = useActiveWorkout();
  const workouts = useCompletedWorkouts();
  const program = useLiveQuery(async () => {
    if (!settings.activeProgramId) return null;
    const p = await db.programs.get(settings.activeProgramId);
    if (!p) return null;
    const templates = await db.templates.where('programId').equals(p.id).sortBy('order');
    return { ...p, templates };
  }, [settings.activeProgramId]);

  const last = workouts?.[0];
  const now = Date.now();
  const week = workouts ? countInRange(workouts, startOfWeek(now).getTime()) : 0;
  const month = workouts ? countInRange(workouts, startOfMonth(now).getTime()) : 0;

  return (
    <Page>
      <Header title="Accueil" subtitle={fmtLongDate(now)} right={<HeaderButton icon="settings" label="Paramètres" onClick={() => nav('/parametres')} accent={false} />} />

      {active && (
        <div className="mx-4 mt-2">
          <Card onClick={() => nav('/entrainement')} className="flex items-center gap-3 bg-accent px-4 py-4 text-accent-fg">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/20">
              <Icon name="play" size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-medium opacity-85">Séance en cours</div>
              <div className="truncate text-[18px] font-semibold">{active.name}</div>
            </div>
            <span className="text-[15px] font-semibold">Reprendre</span>
          </Card>
        </div>
      )}

      {/* Programme actif */}
      <Section title="Programme actuel">
        {program === undefined ? (
          <div className="h-24 rounded-2xl bg-card" />
        ) : program ? (
          <Card className="p-4">
            <button className="flex w-full items-center text-left" onClick={() => nav(`/programmes/${program.id}`)}>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[19px] font-semibold">{program.name}</div>
                <div className="text-[14px] text-muted">
                  {program.templates.length} séance{program.templates.length > 1 ? 's' : ''}
                </div>
              </div>
              <Icon name="chevronRight" size={18} className="text-muted/60" />
            </button>
            {!active && (
              <Button block size="lg" icon="play" className="mt-3" onClick={() => nav('/entrainement')}>
                Commencer un entraînement
              </Button>
            )}
          </Card>
        ) : (
          <Card className="p-4">
            <div className="text-[17px] font-semibold">Aucun programme actif</div>
            <div className="mt-0.5 text-[15px] text-muted">Créez un programme ou commencez un entraînement libre.</div>
            <div className="mt-3 flex flex-col gap-2">
              {!active && (
                <Button block icon="play" onClick={() => nav('/entrainement')}>
                  Commencer un entraînement
                </Button>
              )}
              <Button
                block
                variant="secondary"
                onClick={async () => {
                  const id = await createExampleProgram();
                  nav(`/programmes/${id}`);
                }}
              >
                Utiliser le programme d’exemple
              </Button>
            </div>
          </Card>
        )}
      </Section>

      {/* Compteurs */}
      <div className="mx-4 mt-4 grid grid-cols-2 gap-2">
        <Stat label="Cette semaine" value={week} sub={week > 1 ? 'entraînements' : 'entraînement'} />
        <Stat label="Ce mois-ci" value={month} sub={month > 1 ? 'entraînements' : 'entraînement'} />
      </div>

      {/* Dernière séance */}
      <Section title="Dernière séance">
        {last ? (
          <List>
            <Row
              title={last.name}
              subtitle={`${fmtRelativeDay(last.date)} · ${workoutSetCount(last)} séries · ${fmtNum(workoutVolume(last, settings.defaultUnit), 0)} ${settings.defaultUnit}`}
              onClick={() => nav(`/historique/${last.id}`)}
            />
          </List>
        ) : (
          <div className="rounded-2xl bg-card px-4 py-4 text-[15px] text-muted">Aucune séance enregistrée pour l’instant.</div>
        )}
      </Section>

      {/* Accès rapides */}
      <Section title="Accès rapide">
        <List>
          <Row title="Programmes" icon="programs" onClick={() => nav('/programmes')} />
          <Row title="Exercices" icon="dumbbell" onClick={() => nav('/exercices')} />
          <Row title="Historique" icon="history" onClick={() => nav('/historique')} />
          <Row title="Statistiques" icon="chart" onClick={() => nav('/statistiques')} />
        </List>
      </Section>
    </Page>
  );
}
