import { forwardRef, useEffect, useState } from 'react';
import { fmtNum, parseNum } from '../../logic/units';
import { cx } from '../../components/ui';

/**
 * Champ numérique optimisé iPhone : clavier numérique, tout le contenu
 * sélectionné au toucher (on tape directement la nouvelle valeur),
 * virgule ou point acceptés.
 */
export const NumInput = forwardRef<
  HTMLInputElement,
  {
    value: number | null;
    onChange: (v: number | null) => void;
    decimal?: boolean;
    placeholder?: string;
    className?: string;
    ariaLabel: string;
    done?: boolean;
  }
>(function NumInput({ value, onChange, decimal, placeholder, className, ariaLabel, done }, ref) {
  const [text, setText] = useState(value === null ? '' : fmtNum(value, 2));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setText(value === null ? '' : fmtNum(value, 2));
  }, [value, focused]);

  return (
    <input
      ref={ref}
      aria-label={ariaLabel}
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      pattern={decimal ? undefined : '[0-9]*'}
      enterKeyHint="done"
      autoComplete="off"
      value={text}
      placeholder={placeholder}
      onFocus={(e) => {
        setFocused(true);
        const el = e.currentTarget;
        // iOS : la sélection doit être différée après le focus
        setTimeout(() => el.select(), 0);
      }}
      onBlur={() => {
        setFocused(false);
        setText(value === null ? '' : fmtNum(value, 2));
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
      onChange={(e) => {
        const raw = e.target.value.replace(/[^\d.,]/g, '');
        setText(raw);
        const n = parseNum(raw);
        if (raw === '') onChange(null);
        else if (n !== null) onChange(decimal ? n : Math.round(n));
      }}
      className={cx(
        'h-11 w-full rounded-[10px] text-center text-[17px] font-semibold tnum outline-none placeholder:font-normal placeholder:text-muted/60 focus:ring-2 focus:ring-accent/50',
        done ? 'bg-success-soft' : 'bg-fill',
        className,
      )}
    />
  );
});
