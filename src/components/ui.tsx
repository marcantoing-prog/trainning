import { type ButtonHTMLAttributes, type ReactNode, type InputHTMLAttributes, forwardRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon, type IconName } from './Icon';

export function cx(...c: (string | false | null | undefined)[]): string {
  return c.filter(Boolean).join(' ');
}

// ───────────── Page & en-tête ─────────────

export function Page({ children, className }: { children?: ReactNode; className?: string }) {
  return <div className={cx('scroll-area min-h-full', className)}>{children}</div>;
}

interface HeaderProps {
  title: string;
  subtitle?: ReactNode;
  back?: boolean | string;
  right?: ReactNode;
  large?: boolean;
}

/** En-tête collant, style iOS (grand titre en option). */
export function Header({ title, subtitle, back, right, large = true }: HeaderProps) {
  const nav = useNavigate();
  return (
    <header className="pt-safe sticky top-0 z-20 bg-bg/85 backdrop-blur-xl">
      <div className="flex h-11 items-center gap-1 px-2">
        {back ? (
          <button
            className="press -ml-1 flex h-11 items-center gap-0.5 pr-2 text-accent"
            onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))}
            aria-label="Retour"
          >
            <Icon name="chevronLeft" size={26} />
            <span className="text-[17px]">Retour</span>
          </button>
        ) : null}
        {!large && <h1 className="min-w-0 flex-1 truncate text-center text-[17px] font-semibold">{title}</h1>}
        {large && <div className="flex-1" />}
        <div className="flex min-w-[44px] items-center justify-end gap-1">{right}</div>
      </div>
      {large && (
        <div className="px-4 pb-2">
          <h1 className="text-[30px] leading-tight font-bold tracking-tight">{title}</h1>
          {subtitle && <div className="mt-0.5 text-[15px] text-muted">{subtitle}</div>}
        </div>
      )}
    </header>
  );
}

export function HeaderButton({ icon, label, onClick, accent = true }: { icon?: IconName; label?: string; onClick: () => void; accent?: boolean }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className={cx('press flex h-11 min-w-[44px] items-center justify-center px-2 text-[17px]', accent ? 'text-accent' : 'text-ink')}
    >
      {icon ? <Icon name={icon} size={24} /> : label}
    </button>
  );
}

// ───────────── Boutons ─────────────

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'md' | 'lg' | 'sm';
  icon?: IconName;
  block?: boolean;
}

export function Button({ variant = 'primary', size = 'md', icon, block, className, children, ...rest }: ButtonProps) {
  const v: Record<Variant, string> = {
    primary: 'bg-accent text-accent-fg font-semibold',
    secondary: 'bg-fill text-ink font-medium',
    ghost: 'text-accent font-medium',
    danger: 'bg-danger/12 text-danger font-semibold',
    success: 'bg-success text-white font-semibold',
  };
  const s = { sm: 'h-9 px-3 text-[15px] rounded-[10px]', md: 'h-12 px-4 text-[17px] rounded-[13px]', lg: 'h-14 px-5 text-[18px] rounded-[15px]' };
  return (
    <button
      {...rest}
      className={cx(
        'press inline-flex items-center justify-center gap-2 disabled:opacity-40',
        v[variant],
        s[size],
        block && 'w-full',
        className,
      )}
    >
      {icon && <Icon name={icon} size={size === 'sm' ? 18 : 20} />}
      {children}
    </button>
  );
}

// ───────────── Listes groupées (style iOS) ─────────────

export function Section({ title, footer, children, className, action }: { title?: ReactNode; footer?: ReactNode; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={cx('mx-4 mt-6', className)}>
      {(title || action) && (
        <div className="mb-1.5 flex items-end justify-between px-1">
          {title && <h2 className="text-[13px] font-medium tracking-wide text-muted uppercase">{title}</h2>}
          {action}
        </div>
      )}
      {children}
      {footer && <p className="mt-1.5 px-1 text-[13px] leading-snug text-muted">{footer}</p>}
    </section>
  );
}

export function Card({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  const C = onClick ? 'button' : 'div';
  return (
    <C onClick={onClick} className={cx('block w-full rounded-2xl bg-card text-left', onClick && 'press', className)}>
      {children}
    </C>
  );
}

export function List({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('divide-y divide-line overflow-hidden rounded-2xl bg-card', className)}>{children}</div>;
}

interface RowProps {
  title: ReactNode;
  subtitle?: ReactNode;
  value?: ReactNode;
  icon?: IconName;
  iconClass?: string;
  onClick?: () => void;
  chevron?: boolean;
  right?: ReactNode;
  danger?: boolean;
  className?: string;
}

export function Row({ title, subtitle, value, icon, iconClass, onClick, chevron, right, danger, className }: RowProps) {
  const C = onClick ? 'button' : 'div';
  return (
    <C onClick={onClick} className={cx('flex min-h-[52px] w-full items-center gap-3 px-4 py-2.5 text-left', onClick && 'active:bg-fill', className)}>
      {icon && (
        <span className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', iconClass ?? 'bg-accent-soft text-accent')}>
          <Icon name={icon} size={18} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className={cx('truncate text-[17px]', danger && 'text-danger')}>{title}</div>
        {subtitle && <div className="truncate text-[14px] text-muted">{subtitle}</div>}
      </div>
      {value !== undefined && <div className="shrink-0 text-[16px] text-muted tnum">{value}</div>}
      {right}
      {(chevron ?? !!onClick) && !right && <Icon name="chevronRight" size={18} className="shrink-0 text-muted/60" />}
    </C>
  );
}

// ───────────── Contrôles ─────────────

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
  size = 'md',
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  className?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div className={cx('flex rounded-[10px] bg-fill p-0.5', className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx(
            'flex-1 rounded-[8px] px-2 font-medium whitespace-nowrap transition-colors',
            size === 'sm' ? 'h-7 text-[13px]' : 'h-8 text-[14px]',
            o.value === value ? 'bg-card text-ink shadow-sm' : 'text-muted',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chip({ active, children, onClick }: { active?: boolean; children: ReactNode; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cx(
        'press h-8 shrink-0 rounded-full px-3 text-[14px] font-medium whitespace-nowrap',
        active ? 'bg-ink text-bg' : 'bg-card text-ink',
      )}
    >
      {children}
    </button>
  );
}

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label?: string }>(function TextInput(
  { label, className, ...rest },
  ref,
) {
  return (
    <label className="block">
      {label && <span className="mb-1 block px-1 text-[13px] font-medium text-muted">{label}</span>}
      <input
        ref={ref}
        {...rest}
        className={cx('h-12 w-full rounded-xl bg-fill px-3.5 text-[17px] outline-none placeholder:text-muted/70 focus:ring-2 focus:ring-accent/40', className)}
      />
    </label>
  );
});

export function SearchInput({ value, onChange, placeholder = 'Rechercher' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        enterKeyHint="search"
        className="h-10 w-full rounded-xl bg-fill pr-9 pl-9 text-[16px] outline-none placeholder:text-muted"
      />
      {value && (
        <button className="absolute top-1/2 right-1 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-muted" onClick={() => onChange('')} aria-label="Effacer">
          <Icon name="x" size={16} />
        </button>
      )}
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon?: IconName; title: string; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-6 flex flex-col items-center py-12 text-center">
      {icon && (
        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-card text-muted">
          <Icon name={icon} size={28} />
        </div>
      )}
      <div className="text-[17px] font-semibold">{title}</div>
      {text && <div className="mt-1 max-w-[300px] text-[15px] leading-snug text-muted">{text}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="rounded-2xl bg-card px-4 py-3">
      <div className="text-[13px] text-muted">{label}</div>
      <div className="mt-0.5 text-[22px] leading-tight font-semibold tnum">{value}</div>
      {sub && <div className="text-[13px] text-muted">{sub}</div>}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx('relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors', checked ? 'bg-success' : 'bg-fill')}
    >
      <span
        className={cx('absolute top-[2px] left-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-transform', checked && 'translate-x-[20px]')}
      />
    </button>
  );
}
