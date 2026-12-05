import { Icon } from './Icon';
import { cx } from './ui';
import { fmtNum } from '../logic/units';

/** Compteur – valeur + (gros boutons tactiles). */
export function Stepper({
  value,
  onChange,
  step = 1,
  min = 0,
  max = 999,
  label,
  suffix,
  className,
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  label?: string;
  suffix?: string;
  className?: string;
}) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v * 1000) / 1000)));
  return (
    <div className={cx('flex items-center justify-between gap-3', className)}>
      {label && <span className="text-[17px]">{label}</span>}
      <div className="flex items-center gap-1">
        <button aria-label={`Diminuer ${label ?? ''}`} className="press flex h-10 w-11 items-center justify-center rounded-xl bg-fill disabled:opacity-30" disabled={value <= min} onClick={() => set(value - step)}>
          <Icon name="minus" size={20} />
        </button>
        <span className="min-w-[52px] text-center text-[19px] font-semibold tnum">
          {fmtNum(value, 2)}
          {suffix && <span className="ml-0.5 text-[14px] font-normal text-muted">{suffix}</span>}
        </span>
        <button aria-label={`Augmenter ${label ?? ''}`} className="press flex h-10 w-11 items-center justify-center rounded-xl bg-fill disabled:opacity-30" disabled={value >= max} onClick={() => set(value + step)}>
          <Icon name="plus" size={20} />
        </button>
      </div>
    </div>
  );
}
