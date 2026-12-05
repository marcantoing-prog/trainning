import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fmtDayMonth, fmtShortDate } from '../logic/dates';
import { fmtNum } from '../logic/units';

/**
 * Graphiques simples à une seule série : ligne (évolution) ou barres (comptages).
 * Couleurs lues depuis les variables CSS du thème (clair/sombre).
 */

interface Colors {
  accent: string;
  grid: string;
  muted: string;
  card: string;
  text: string;
}

function readColors(): Colors {
  const cs = getComputedStyle(document.documentElement);
  const v = (n: string, f: string) => cs.getPropertyValue(n).trim() || f;
  return {
    accent: v('--app-accent', '#d9480f'),
    grid: v('--app-chart-grid', 'rgba(0,0,0,0.1)'),
    muted: v('--app-muted', '#777'),
    card: v('--app-card', '#fff'),
    text: v('--app-text', '#111'),
  };
}

export function useThemeColors(): Colors {
  const [c, setC] = useState<Colors>(readColors);
  useEffect(() => {
    const obs = new MutationObserver(() => setC(readColors()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  return c;
}

function TooltipBox({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-xl bg-ink px-3 py-2 text-bg shadow-lg">
      <div className="text-[12px] opacity-75">{title}</div>
      <div className="text-[15px] font-semibold tnum">{value}</div>
    </div>
  );
}

export interface Point {
  x: number; // date (ms)
  y: number;
}

export function TrendChart({ data, format, height = 200, reversed }: { data: Point[]; format: (v: number) => string; height?: number; reversed?: boolean }) {
  const c = useThemeColors();
  if (data.length === 0) return <div className="flex items-center justify-center text-[15px] text-muted" style={{ height }}>Aucune donnée sur cette période</div>;
  const single = data.length === 1;
  return (
    <div style={{ height }} className="select-none">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={c.grid} />
          <XAxis
            dataKey="x"
            type="number"
            scale="time"
            domain={single ? [data[0].x - 86_400_000 * 3, data[0].x + 86_400_000 * 3] : ['dataMin', 'dataMax']}
            tickFormatter={(v) => fmtDayMonth(v)}
            tick={{ fill: c.muted, fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            minTickGap={28}
          />
          <YAxis
            width={44}
            tick={{ fill: c.muted, fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => fmtNum(v, 0)}
            domain={['auto', 'auto']}
            reversed={reversed}
            allowDecimals={false}
          />
          <Tooltip
            cursor={{ stroke: c.muted, strokeWidth: 1, strokeDasharray: '3 3' }}
            content={({ active, payload }) =>
              active && payload?.length ? <TooltipBox title={fmtShortDate(Number(payload[0].payload.x))} value={format(Number(payload[0].payload.y))} /> : null
            }
          />
          <Line
            type="monotone"
            dataKey="y"
            stroke={c.accent}
            strokeWidth={2}
            dot={{ r: 4, fill: c.accent, stroke: c.card, strokeWidth: 2 }}
            activeDot={{ r: 6, fill: c.accent, stroke: c.card, strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CountBars({ data, label, height = 180 }: { data: { label: string; title: string; value: number }[]; label: (v: number) => string; height?: number }) {
  const c = useThemeColors();
  return (
    <div style={{ height }} className="select-none">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 4, bottom: 0, left: 0 }} barCategoryGap={2}>
          <CartesianGrid vertical={false} stroke={c.grid} />
          <XAxis dataKey="label" tick={{ fill: c.muted, fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={8} />
          <YAxis width={28} tick={{ fill: c.muted, fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip
            cursor={{ fill: c.grid }}
            content={({ active, payload }) => (active && payload?.length ? <TooltipBox title={String(payload[0].payload.title)} value={label(Number(payload[0].payload.value))} /> : null)}
          />
          <Bar dataKey="value" fill={c.accent} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Barres horizontales en HTML (libellés lisibles, pas de légende nécessaire). */
export function HBars({ rows, format }: { rows: { key: string; label: string; value: number; sub?: string }[]; format: (v: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="space-y-2.5">
      {rows.map((r) => (
        <div key={r.key}>
          <div className="flex items-baseline justify-between gap-2 text-[15px]">
            <span className="truncate">{r.label}</span>
            <span className="shrink-0 font-semibold tnum">
              {format(r.value)}
              {r.sub && <span className="ml-1.5 text-[13px] font-normal text-muted">{r.sub}</span>}
            </span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-fill">
            <div className="h-full rounded-full bg-accent" style={{ width: `${(r.value / max) * 100}%`, minWidth: r.value > 0 ? 4 : 0 }} />
          </div>
        </div>
      ))}
    </div>
  );
}
