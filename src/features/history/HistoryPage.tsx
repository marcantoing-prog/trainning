import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { useCompletedWorkouts, useSettings } from '../../hooks/useData';
import { Button, Empty, Header, HeaderButton, Page, Segmented, TextInput, cx } from '../../components/ui';
import { Sheet } from '../../components/Sheet';
import { Icon } from '../../components/Icon';
import { addMonths, dayKey, fmtLongDate, fmtMonthYear, fromDateInput, sameDay, startOfMonth, startOfWeek, toDateInput, addDays } from '../../logic/dates';
import { workoutSetCount, workoutVolume } from '../../logic/stats';
import { fmtNum } from '../../logic/units';
import { createManualWorkout } from '../../data/repo';
import type { Workout } from '../../models/types';

export function HistoryPage() {
  const nav = useNavigate();
  const workouts = useCompletedWorkouts();
  const [view, setView] = useState<'list' | 'calendar'>(() => {
    try {
      return sessionStorage.getItem('muscu-history-view') === 'calendar' ? 'calendar' : 'list';
    } catch {
      return 'list';
    }
  });
  const [adding, setAdding] = useState(false);

  const changeView = (v: 'list' | 'calendar') => {
    setView(v);
    try {
      sessionStorage.setItem('muscu-history-view', v);
    } catch {
      /* ignore */
    }
  };

  return (
    <Page>
      <Header
        title="Historique"
        subtitle={workouts ? `${workouts.length} séance${workouts.length > 1 ? 's' : ''}` : undefined}
        right={<HeaderButton icon="plus" label="Ajouter une séance passée" onClick={() => setAdding(true)} />}
      />
      <div className="mx-4 mt-1">
        <Segmented
          value={view}
          onChange={changeView}
          options={[
            { value: 'list', label: 'Liste' },
            { value: 'calendar', label: 'Calendrier' },
          ]}
        />
      </div>

      {workouts && workouts.length === 0 ? (
        <Empty
          icon="history"
          title="Aucune séance"
          text="Vos séances terminées apparaîtront ici. Vous pouvez aussi enregistrer une séance passée."
          action={
            <Button variant="secondary" icon="plus" onClick={() => setAdding(true)}>
              Séance passée
            </Button>
          }
        />
      ) : view === 'list' ? (
        <HistoryList workouts={workouts ?? []} onOpen={(id) => nav(`/historique/${id}`)} />
      ) : (
        <HistoryCalendar workouts={workouts ?? []} onOpen={(id) => nav(`/historique/${id}`)} />
      )}

      <ManualWorkoutSheet open={adding} onClose={() => setAdding(false)} onCreated={(id) => nav(`/historique/${id}/modifier`)} />
    </Page>
  );
}

function WorkoutRow({ w, onOpen, showDate = true }: { w: Workout; onOpen: (id: string) => void; showDate?: boolean }) {
  const settings = useSettings();
  const d = new Date(w.date);
  return (
    <button className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-fill" onClick={() => onOpen(w.id)}>
      {showDate && (
        <div className="flex w-11 shrink-0 flex-col items-center rounded-xl bg-fill py-1">
          <span className="text-[11px] font-semibold text-accent uppercase">{d.toLocaleDateString('fr-CA', { weekday: 'short' }).replace('.', '')}</span>
          <span className="text-[19px] leading-tight font-semibold tnum">{d.getDate()}</span>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[17px]">{w.name}</div>
        <div className="truncate text-[14px] text-muted">
          {w.exercises.length} exercice{w.exercises.length > 1 ? 's' : ''} · {workoutSetCount(w)} séries · {fmtNum(workoutVolume(w, settings.defaultUnit), 0)} {settings.defaultUnit}
        </div>
      </div>
      <Icon name="chevronRight" size={18} className="text-muted/60" />
    </button>
  );
}

function HistoryList({ workouts, onOpen }: { workouts: Workout[]; onOpen: (id: string) => void }) {
  const [limit, setLimit] = useState(60);
  const groups = useMemo(() => {
    const out: { key: number; items: Workout[] }[] = [];
    for (const w of workouts.slice(0, limit)) {
      const k = startOfMonth(w.date).getTime();
      const g = out[out.length - 1];
      if (g && g.key === k) g.items.push(w);
      else out.push({ key: k, items: [w] });
    }
    return out;
  }, [workouts, limit]);

  return (
    <>
      {groups.map((g) => (
        <section key={g.key} className="mx-4 mt-5">
          <h2 className="mb-1.5 px-1 text-[13px] font-medium tracking-wide text-muted uppercase">
            {fmtMonthYear(g.key)} · {g.items.length}
          </h2>
          <div className="divide-y divide-line overflow-hidden rounded-2xl bg-card">
            {g.items.map((w) => (
              <WorkoutRow key={w.id} w={w} onOpen={onOpen} />
            ))}
          </div>
        </section>
      ))}
      {workouts.length > limit && (
        <div className="mx-4 mt-4">
          <Button variant="secondary" block onClick={() => setLimit((l) => l + 60)}>
            Afficher plus
          </Button>
        </div>
      )}
    </>
  );
}

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

function HistoryCalendar({ workouts, onOpen }: { workouts: Workout[]; onOpen: (id: string) => void }) {
  const [month, setMonth] = useState(() => startOfMonth(Date.now()).getTime());
  const [day, setDay] = useState<number>(() => Date.now());

  const byDay = useMemo(() => {
    const m = new Map<string, Workout[]>();
    for (const w of workouts) {
      const k = dayKey(w.date);
      m.set(k, [...(m.get(k) ?? []), w]);
    }
    return m;
  }, [workouts]);

  const cells = useMemo(() => {
    const first = startOfWeek(month);
    const out: Date[] = [];
    for (let i = 0; i < 42; i++) out.push(addDays(first, i));
    // Retire la dernière ligne si entièrement dans le mois suivant
    const m = new Date(month).getMonth();
    return out[35].getMonth() !== m ? out.slice(0, 35) : out;
  }, [month]);

  const monthCount = workouts.filter((w) => startOfMonth(w.date).getTime() === month).length;
  const selected = byDay.get(dayKey(day)) ?? [];

  return (
    <div className="mx-4 mt-4">
      <div className="rounded-2xl bg-card p-3">
        <div className="mb-2 flex items-center">
          <button className="press flex h-10 w-10 items-center justify-center text-accent" onClick={() => setMonth(addMonths(month, -1).getTime())} aria-label="Mois précédent">
            <Icon name="chevronLeft" />
          </button>
          <div className="flex-1 text-center">
            <div className="text-[17px] font-semibold">{fmtMonthYear(month)}</div>
            <div className="text-[13px] text-muted">
              {monthCount} séance{monthCount > 1 ? 's' : ''}
            </div>
          </div>
          <button className="press flex h-10 w-10 items-center justify-center text-accent" onClick={() => setMonth(addMonths(month, 1).getTime())} aria-label="Mois suivant">
            <Icon name="chevronRight" />
          </button>
        </div>
        <div className="grid grid-cols-7 text-center text-[12px] font-semibold text-muted">
          {WEEKDAYS.map((d, i) => (
            <div key={i} className="py-1">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-y-1">
          {cells.map((d) => {
            const inMonth = d.getMonth() === new Date(month).getMonth();
            const has = byDay.has(dayKey(d));
            const isSel = sameDay(d, day);
            const today = sameDay(d, Date.now());
            return (
              <button key={d.getTime()} onClick={() => setDay(d.getTime())} className="flex h-11 items-center justify-center" aria-label={fmtLongDate(d.getTime())}>
                <span
                  className={cx(
                    'flex h-9 w-9 items-center justify-center rounded-full text-[16px] tnum',
                    !inMonth && 'opacity-30',
                    has && 'bg-accent font-semibold text-accent-fg',
                    !has && isSel && 'bg-fill',
                    has && isSel && 'ring-2 ring-accent ring-offset-2 ring-offset-card',
                    !has && today && 'font-semibold text-accent',
                  )}
                >
                  {d.getDate()}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <h2 className="mt-5 mb-1.5 px-1 text-[13px] font-medium tracking-wide text-muted uppercase">{fmtLongDate(day)}</h2>
      {selected.length ? (
        <div className="divide-y divide-line overflow-hidden rounded-2xl bg-card">
          {selected.map((w) => (
            <WorkoutRow key={w.id} w={w} onOpen={onOpen} showDate={false} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-card px-4 py-4 text-[15px] text-muted">Aucune séance ce jour-là.</div>
      )}
    </div>
  );
}

function ManualWorkoutSheet({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const [date, setDate] = useState(() => toDateInput(addDays(Date.now(), -1).getTime()));
  const [name, setName] = useState('');
  const [templateId, setTemplateId] = useState('');
  const options = useLiveQuery(async () => {
    const programs = (await db.programs.toArray()).filter((p) => !p.archived);
    const templates = await db.templates.toArray();
    return programs.flatMap((p) => templates.filter((t) => t.programId === p.id).sort((a, b) => a.order - b.order).map((t) => ({ id: t.id, label: `${p.name} — ${t.name}`, name: t.name })));
  }, [open]);

  return (
    <Sheet open={open} onClose={onClose} title="Séance passée">
      <div className="space-y-3 px-4 pb-6">
        <TextInput label="Date" type="date" value={date} max={toDateInput(Date.now())} onChange={(e) => setDate(e.target.value)} />
        <label className="block">
          <span className="mb-1 block px-1 text-[13px] font-medium text-muted">À partir d’une séance-modèle (facultatif)</span>
          <select
            className="h-12 w-full rounded-xl bg-fill px-3.5 text-[17px] outline-none"
            value={templateId}
            onChange={(e) => {
              setTemplateId(e.target.value);
              const o = options?.find((x) => x.id === e.target.value);
              if (o && !name) setName(o.name);
            }}
          >
            <option value="">Aucune (séance vide)</option>
            {(options ?? []).map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <TextInput label="Nom" value={name} placeholder="Ex. Jambes" onChange={(e) => setName(e.target.value)} />
        <Button
          block
          size="lg"
          disabled={!date}
          onClick={async () => {
            const id = await createManualWorkout(fromDateInput(date, 18), name, templateId || undefined);
            onClose();
            setName('');
            setTemplateId('');
            onCreated(id);
          }}
        >
          Créer et saisir les séries
        </Button>
        <p className="px-1 text-[13px] text-muted">Validez (✓) chaque série réalisée : les séries non validées ne sont pas conservées.</p>
      </div>
    </Sheet>
  );
}
