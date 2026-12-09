import { useRef } from 'react';
import type { WorkoutExercise, WorkoutSet } from '../../models/types';
import { Icon } from '../../components/Icon';
import { cx } from '../../components/ui';
import { NumInput } from './NumInput';
import { fmtNum } from '../../logic/units';
import { previousForSet, repsLabel, type LastPerformance } from '../../logic/workout';
import { isRecordSet, type PriorBest } from '../../logic/stats';
import { weightFieldLabel } from '../../models/labels';
import { fmtRelativeDay } from '../../logic/dates';

export interface ExerciseContext {
  last: LastPerformance | null;
  best: PriorBest | null;
  youtubeUrl?: string;
}

interface Props {
  we: WorkoutExercise;
  ctx?: ExerciseContext;
  selectedSetId: string | null;
  increment: number;
  onSelect: (setId: string) => void;
  onSetChange: (setId: string, patch: Partial<WorkoutSet>) => void;
  onToggleDone: (setId: string) => void;
  onSetMenu: (setId: string) => void;
  onDeleteSet: (setId: string) => void;
  onAddSet: () => void;
  onMenu: () => void;
  onVideo?: () => void;
  onHistory: () => void;
  onUnskip: () => void;
}

function prevLabel(s: WorkoutSet | null, type: WorkoutExercise['type']): string {
  if (!s) return '—';
  const r = s.reps ?? '—';
  if (s.weight === null || (type === 'bodyweight' && s.weight === 0)) return `${r} rép.`;
  return `${fmtNum(s.weight)} × ${r}`;
}

export function ExerciseCard(p: Props) {
  const { we, ctx } = p;
  const weightRefs = useRef(new Map<string, HTMLInputElement | null>());
  const repsRefs = useRef(new Map<string, HTMLInputElement | null>());
  const needsWeight = we.type === 'free' || we.type === 'machine' || we.type === 'assisted';

  if (we.skipped) {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-card px-4 py-3 opacity-70">
        <Icon name="skip" size={18} className="text-muted" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[16px] font-medium line-through decoration-muted/50">{we.name}</div>
          <div className="text-[13px] text-muted">Ignoré</div>
        </div>
        <button className="press h-9 rounded-full bg-fill px-3 text-[14px] font-medium text-accent" onClick={p.onUnskip}>
          Reprendre
        </button>
        <button className="press flex h-9 w-9 items-center justify-center text-muted" onClick={p.onMenu} aria-label="Options">
          <Icon name="more" size={22} />
        </button>
      </div>
    );
  }

  let workIdx = 0;
  return (
    <div className="rounded-2xl bg-card pb-2">
      <div className="flex items-start gap-1 px-4 pt-3 pb-1">
        <button className="min-w-0 flex-1 text-left" onClick={p.onMenu}>
          <div className="text-[18px] leading-tight font-semibold">{we.name}</div>
          <div className="mt-0.5 text-[14px] text-muted">
            Objectif {we.targetSets} × {repsLabel(we.repsMin, we.repsMax)}
            {ctx?.last ? ` · dernière ${fmtRelativeDay(ctx.last.date)}` : ctx ? ' · première fois' : ''}
          </div>
        </button>
        {p.onVideo && (
          <button className="press -mt-1 flex h-10 w-10 items-center justify-center rounded-full text-accent" onClick={p.onVideo} aria-label="Vidéo">
            <Icon name="video" size={22} />
          </button>
        )}
        <button className="press -mt-1 flex h-10 w-10 items-center justify-center rounded-full text-muted" onClick={p.onHistory} aria-label="Historique de l’exercice">
          <Icon name="history" size={21} />
        </button>
        <button className="press -mt-1 -mr-2 flex h-10 w-10 items-center justify-center rounded-full text-muted" onClick={p.onMenu} aria-label="Options de l’exercice">
          <Icon name="more" size={22} />
        </button>
      </div>

      <div className="grid grid-cols-[22px_26px_1fr_72px_56px_46px] items-center gap-1.5 px-3 pt-1 pb-1 text-[11px] font-semibold tracking-wide text-muted uppercase">
        <span />
        <span className="text-center">N°</span>
        <span className="pl-1">Précédent</span>
        <span className="text-center">
          {weightFieldLabel(we.type)} {we.unit}
        </span>
        <span className="text-center">Rép.</span>
        <span className="text-center">Fait</span>
      </div>

      {we.sets.map((s, i) => {
        if (!s.warmup) workIdx++;
        const prev = previousForSet(we, i, ctx?.last ?? null);
        const selected = p.selectedSetId === s.id;
        const record = s.done && !s.warmup && ctx?.best ? isRecordSet(s.weight, s.reps, we.type, ctx.best) : false;
        return (
          <div key={s.id} className={cx('px-3 transition-colors', selected && 'bg-accent-soft/60')}>
            <div className="grid grid-cols-[22px_26px_1fr_72px_56px_46px] items-center gap-1.5 py-1" onClick={() => p.onSelect(s.id)}>
              <button
                className="press -ml-1 flex h-9 w-7 items-center justify-center text-muted/60 active:text-danger"
                onClick={(e) => {
                  e.stopPropagation();
                  p.onDeleteSet(s.id);
                }}
                aria-label={`Supprimer la série ${s.warmup ? 'd’échauffement' : workIdx}`}
              >
                <Icon name="minusCircle" size={19} />
              </button>
              <button
                className={cx('h-9 rounded-lg text-center text-[15px] font-semibold', s.warmup ? 'text-accent' : 'text-ink')}
                onClick={(e) => {
                  e.stopPropagation();
                  p.onSetMenu(s.id);
                }}
                aria-label={`Options de la série ${s.warmup ? 'd’échauffement' : workIdx}`}
              >
                {s.warmup ? 'É' : workIdx}
              </button>
              <button
                className="truncate pl-1 text-left text-[15px] text-muted tnum"
                onClick={(e) => {
                  e.stopPropagation();
                  if (prev) p.onSetChange(s.id, { weight: prev.weight, reps: prev.reps });
                }}
                aria-label="Reprendre la valeur précédente"
              >
                {prevLabel(prev, we.type)}
              </button>
              <NumInput
                ref={(el) => {
                  weightRefs.current.set(s.id, el);
                }}
                ariaLabel={`${weightFieldLabel(we.type)} série ${workIdx}`}
                value={s.weight}
                decimal
                placeholder={we.type === 'bodyweight' ? '0' : '—'}
                done={s.done}
                onChange={(v) => p.onSetChange(s.id, { weight: v })}
              />
              <NumInput
                ref={(el) => {
                  repsRefs.current.set(s.id, el);
                }}
                ariaLabel={`Répétitions série ${workIdx}`}
                value={s.reps}
                placeholder={s.warmup ? '—' : repsLabel(we.repsMin, we.repsMax)}
                done={s.done}
                onChange={(v) => p.onSetChange(s.id, { reps: v })}
              />
              <button
                aria-label={s.done ? 'Annuler la validation' : 'Valider la série'}
                aria-pressed={s.done}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!s.done) {
                    if (needsWeight && s.weight === null) return weightRefs.current.get(s.id)?.focus();
                    if (s.reps === null || s.reps <= 0) return repsRefs.current.get(s.id)?.focus();
                  }
                  p.onToggleDone(s.id);
                }}
                className={cx(
                  'press relative flex h-11 w-[46px] items-center justify-center rounded-[10px]',
                  s.done ? 'bg-success text-white' : 'bg-fill text-muted/70',
                )}
              >
                <Icon name="check" size={24} strokeWidth={3} />
                {record && (
                  <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-accent-fg" title="Record personnel" aria-label="Record personnel">
                    <Icon name="star" size={12} strokeWidth={2.5} />
                  </span>
                )}
              </button>
            </div>
            {selected && (
              <div className="grid grid-cols-4 gap-1.5 pt-0.5 pb-2">
                <QuickBtn label={`−${fmtNum(p.increment)}`} onClick={() => p.onSetChange(s.id, { weight: Math.max(0, (s.weight ?? 0) - p.increment) })} />
                <QuickBtn label={`+${fmtNum(p.increment)}`} onClick={() => p.onSetChange(s.id, { weight: (s.weight ?? 0) + p.increment })} />
                <QuickBtn label="−1 rép." onClick={() => p.onSetChange(s.id, { reps: Math.max(0, (s.reps ?? 0) - 1) })} />
                <QuickBtn label="+1 rép." onClick={() => p.onSetChange(s.id, { reps: (s.reps ?? 0) + 1 })} />
              </div>
            )}
          </div>
        );
      })}

      <div className="px-3 pt-1">
        <button className="press flex h-10 w-full items-center justify-center gap-1.5 rounded-[10px] text-[15px] font-medium text-accent" onClick={p.onAddSet}>
          <Icon name="plus" size={18} /> Ajouter une série
        </button>
      </div>
    </div>
  );
}

function QuickBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      className="press h-11 rounded-[10px] bg-card text-[15px] font-semibold tnum shadow-[0_0_0_1px_var(--app-line)]"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {label}
    </button>
  );
}
