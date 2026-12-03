// 차트 컴포넌트 — 범주형 팔레트는 validate_palette.js로 검증했어요 (CVD ΔE ≥ 9.6)
import { useMemo, useState, type ReactNode } from 'react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { evLabel } from '../data/catalog';
import { fmt, pct } from '../lib/util';

export const PALETTE = ['#3182F6', '#F08C00', '#0F9E8E', '#A234C7', '#E8577A', '#6E8A1E'];
export const OTHER = '#B0B8C1';
export const colorAt = (i: number) => PALETTE[i] ?? OTHER;
/** 그룹 키별 고정 색 — 필터로 시리즈 수가 바뀌어도 같은 엔티티는 같은 색 */
export const variantColor = (key: string) => ({ A: '#8B95A1', B: '#3182F6', C: '#F08C00', D: '#0F9E8E', E: '#A234C7' } as Record<string, string>)[key] ?? OTHER;

export interface SeriesIn { name: string; values: number[] }
function fold(series: SeriesIn[], max = 6): SeriesIn[] {
  if (series.length <= max) return series;
  const head = series.slice(0, max - 1);
  const rest = series.slice(max - 1);
  return [...head, { name: '그 외', values: rest[0].values.map((_, i) => rest.reduce((s, r) => s + r.values[i], 0)) }];
}

export function ChartTip({ active, payload, label, format, labelFmt }: {
  active?: boolean; payload?: { name: string; value: number; color?: string; payload?: Record<string, unknown> }[]; label?: string;
  format?: (v: number) => string; labelFmt?: (l: string) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tip">
      <div className="chart-tip-title">{labelFmt ? labelFmt(String(label)) : label}</div>
      {payload.map((p) => (
        <div key={p.name} className="chart-tip-row">
          <span className="flex center gap6"><span className="dot" style={{ background: p.color }} />{p.name}</span>
          <b>{format ? format(Number(p.value)) : fmt(Number(p.value))}</b>
        </div>
      ))}
    </div>
  );
}

export function Legend({ items }: { items: { name: string; color: string }[] }) {
  if (items.length < 2) return null;
  return <div className="legend">{items.map((i) => <span key={i.name}><span className="dot" style={{ background: i.color }} />{i.name}</span>)}</div>;
}

export function TrendChart({ labels, series, kind = 'line', height = 260, format, colors, yFormat, stacked, legend = true }: {
  labels: string[]; series: SeriesIn[]; kind?: 'line' | 'area' | 'bar'; height?: number; format?: (v: number) => string;
  colors?: string[]; yFormat?: (v: number) => string; stacked?: boolean; legend?: boolean;
}) {
  const s = fold(series);
  const data = useMemo(() => labels.map((l, i) => Object.fromEntries([['label', l], ...s.map((x) => [x.name, x.values[i]])])), [labels, s]);
  const col = (i: number, name: string) => (name === '그 외' ? OTHER : colors?.[i] ?? colorAt(i));
  const axis = {
    x: <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} dy={6} />,
    y: <YAxis tickLine={false} axisLine={false} width={52} tickFormatter={yFormat ?? ((v: number) => (Math.abs(v) >= 10000 ? `${Math.round(v / 10000)}만` : fmt(v)))} />,
    grid: <CartesianGrid vertical={false} stroke="#F2F4F6" />,
    tip: <Tooltip content={<ChartTip format={format} />} cursor={kind === 'bar' ? { fill: 'rgba(0,0,0,.03)' } : { stroke: '#D1D6DB', strokeDasharray: '4 4' }} />,
  };
  return (
    <div>
      {legend && s.length > 1 && <div className="mb12"><Legend items={s.map((x, i) => ({ name: x.name, color: col(i, x.name) }))} /></div>}
      <div style={{ height }}>
        <ResponsiveContainer>
          {kind === 'bar' ? (
            <BarChart data={data} barGap={2} barCategoryGap="22%">
              {axis.grid}{axis.x}{axis.y}{axis.tip}
              {s.map((x, i) => <Bar key={x.name} dataKey={x.name} fill={col(i, x.name)} radius={stacked ? [0, 0, 0, 0] : [4, 4, 0, 0]} maxBarSize={28} stackId={stacked ? 's' : undefined} stroke={stacked ? '#fff' : undefined} strokeWidth={stacked ? 1 : 0} />)}
            </BarChart>
          ) : kind === 'area' ? (
            <AreaChart data={data}>
              {axis.grid}{axis.x}{axis.y}{axis.tip}
              {s.map((x, i) => <Area key={x.name} type="monotone" dataKey={x.name} stroke={col(i, x.name)} strokeWidth={2} fill={col(i, x.name)} fillOpacity={stacked ? 0.85 : 0.08} stackId={stacked ? 's' : undefined} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }} />)}
            </AreaChart>
          ) : (
            <LineChart data={data}>
              {axis.grid}{axis.x}{axis.y}{axis.tip}
              {s.map((x, i) => <Line key={x.name} type="monotone" dataKey={x.name} stroke={col(i, x.name)} strokeWidth={2} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }} />)}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function Donut({ data, format = fmt, height = 200 }: { data: { name: string; value: number }[]; format?: (v: number) => string; height?: number }) {
  const folded = data.length > 6 ? [...data.slice(0, 5), { name: '그 외', value: data.slice(5).reduce((s, d) => s + d.value, 0) }] : data;
  const total = folded.reduce((s, d) => s + d.value, 0);
  return (
    <div className="flex center gap20 wrap">
      <div style={{ width: height, height, position: 'relative', flexShrink: 0, overflow: 'hidden' }}>
        <ResponsiveContainer>
          <PieChart>
            <Pie data={folded} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="100%" stroke="#fff" strokeWidth={2} startAngle={90} endAngle={-270} isAnimationActive>
              {folded.map((d, i) => <Cell key={d.name} fill={d.name === '그 외' ? OTHER : colorAt(i)} />)}
            </Pie>
            <Tooltip content={<ChartTip format={(v) => `${format(v)} (${pct(v / total)})`} />} />
          </PieChart>
        </ResponsiveContainer>
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
          <div style={{ textAlign: 'center' }}><div className="t7 subtle">전체</div><div className="t4 tnum">{format(total)}</div></div>
        </div>
      </div>
      <div className="col gap8 grow" style={{ minWidth: 140 }}>
        {folded.map((d, i) => (
          <div key={d.name} className="flex center gap8 t6">
            <span className="dot" style={{ background: d.name === '그 외' ? OTHER : colorAt(i) }} />
            <span className="grow ellipsis" style={{ color: 'var(--grey700)' }}>{d.name}</span>
            <b className="tnum">{pct(d.value / total)}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 퍼널 막대 — 단계별 전환율과 이탈을 함께 보여줘요 */
export function FunnelBars({ steps, height = 240, color = '#3182F6' }: { steps: { event: string; users: number; fromStart: number; fromPrev: number; drop: number }[]; height?: number; color?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div className="flex gap12" style={{ alignItems: 'flex-end', height: height + 64 }}>
      {steps.map((s, i) => (
        <div key={s.event + i} className="grow col" style={{ alignItems: 'stretch', position: 'relative' }} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
          <div className="t4 tnum" style={{ marginBottom: 6 }}>{pct(s.fromStart)}</div>
          <div style={{ height, background: 'var(--grey50)', borderRadius: 10, position: 'relative', display: 'flex', alignItems: 'flex-end' }}>
            <div style={{ width: '100%', height: `${Math.max(2, s.fromStart * 100)}%`, background: color, opacity: hover === null || hover === i ? 1 : 0.55, borderRadius: '4px 4px 10px 10px', transition: 'height .6s var(--ease), opacity .15s' }} />
            {hover === i && (
              <div className="chart-tip" style={{ position: 'absolute', bottom: '50%', left: '50%', transform: 'translateX(-50%)', zIndex: 5, whiteSpace: 'nowrap' }}>
                <div className="chart-tip-title">{i + 1}단계 · {evLabel(s.event)}</div>
                <div className="chart-tip-row"><span>사용자</span><b>{fmt(s.users)}명</b></div>
                <div className="chart-tip-row"><span>첫 단계 대비</span><b>{pct(s.fromStart)}</b></div>
                {i > 0 && <div className="chart-tip-row"><span>이전 단계 대비</span><b>{pct(s.fromPrev)}</b></div>}
                {i > 0 && <div className="chart-tip-row"><span>이탈</span><b>{fmt(s.drop)}명</b></div>}
              </div>
            )}
          </div>
          <div className="t6 mt8 ellipsis" style={{ color: 'var(--grey700)' }}><span className="subtle">{i + 1}</span> {evLabel(s.event)}</div>
          <div className="t7 subtle tnum">{fmt(s.users)}명</div>
        </div>
      ))}
    </div>
  );
}

export function Sparkline({ values, color = '#3182F6', height = 40 }: { values: number[]; color?: string; height?: number }) {
  const data = values.map((v, i) => ({ i, v }));
  return (
    <div style={{ height, width: '100%' }}>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 2, bottom: 2, left: 0, right: 0 }}>
          <defs><linearGradient id={`sg${color.slice(1)}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity={0.2} /><stop offset="1" stopColor={color} stopOpacity={0} /></linearGradient></defs>
          <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#sg${color.slice(1)})`} dot={false} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** 신뢰구간 막대 — 0 기준선 대비 개선율 범위 */
export function CIBar({ ci, domain = 0.4, significant }: { ci: [number, number]; domain?: number; significant?: boolean }) {
  const toX = (v: number) => 50 + (Math.max(-domain, Math.min(domain, v)) / domain) * 50;
  const lo = toX(ci[0]), hi = toX(ci[1]);
  const positive = ci[0] > 0, negative = ci[1] < 0;
  const color = significant ? (positive ? 'var(--green500)' : negative ? 'var(--red500)' : 'var(--grey400)') : 'var(--grey400)';
  return (
    <div style={{ position: 'relative', height: 18, width: 140 }} title={`95% 신뢰구간 ${pct(ci[0])} ~ ${pct(ci[1])}`}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 8, height: 2, background: 'var(--grey100)', borderRadius: 1 }} />
      <div style={{ position: 'absolute', left: '50%', top: 2, width: 1, height: 14, background: 'var(--grey300)' }} />
      <div style={{ position: 'absolute', left: `${lo}%`, width: `${Math.max(1.5, hi - lo)}%`, top: 5, height: 8, background: color, borderRadius: 4 }} />
    </div>
  );
}

/** 사용자 경로 Sankey (직접 레이아웃) */
export function Sankey({ nodes, links, height = 420, label = evLabel }: {
  nodes: { id: string; col: number; name: string; value: number }[]; links: { source: string; target: string; value: number }[]; height?: number; label?: (n: string) => string;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const layout = useMemo(() => {
    const cols = Math.max(...nodes.map((n) => n.col)) + 1;
    const W = 1000, nodeW = 12, pad = 14, top = 24;
    const colTotals = Array.from({ length: cols }, (_, c) => nodes.filter((n) => n.col === c).reduce((s, n) => s + n.value, 0));
    const maxTotal = Math.max(...colTotals);
    const maxCount = Math.max(...Array.from({ length: cols }, (_, c) => nodes.filter((n) => n.col === c).length));
    const scale = (height - top - pad * (maxCount - 1) - 8) / maxTotal;
    const pos = new Map<string, { x: number; y: number; h: number; outY: number; inY: number }>();
    const colors = new Map<string, string>();
    const names = [...new Set(nodes.filter((n) => n.name !== '이탈' && n.name !== '그 외').sort((a, b) => b.value - a.value).map((n) => n.name))];
    names.forEach((n, i) => colors.set(n, colorAt(i)));
    for (let c = 0; c < cols; c++) {
      const list = nodes.filter((n) => n.col === c).sort((a, b) => (a.name === '이탈' ? 1 : b.name === '이탈' ? -1 : a.name === '그 외' ? 1 : b.name === '그 외' ? -1 : b.value - a.value));
      let y = top;
      const x = cols === 1 ? 0 : (c / (cols - 1)) * (W - nodeW - 150);
      list.forEach((n) => { const h = Math.max(3, n.value * scale); pos.set(n.id, { x, y, h, outY: y, inY: y }); y += h + pad; });
    }
    const paths = [...links].sort((a, b) => b.value - a.value).map((l) => {
      const s = pos.get(l.source)!, t = pos.get(l.target)!;
      const w = Math.max(1, l.value * scale);
      const y0 = s.outY + w / 2, y1 = t.inY + w / 2;
      s.outY += w; t.inY += w;
      const x0 = s.x + nodeW, x1 = t.x, mx = (x0 + x1) / 2;
      return { ...l, d: `M${x0},${y0} C${mx},${y0} ${mx},${y1} ${x1},${y1}`, w };
    });
    return { pos, paths, colors, W, nodeW };
  }, [nodes, links, height]);
  const colorOf = (name: string) => (name === '이탈' ? '#D1D6DB' : name === '그 외' ? OTHER : layout.colors.get(name) ?? OTHER);
  const nameOf = (id: string) => id.slice(id.indexOf(':') + 1);
  const total = nodes.filter((n) => n.col === 0).reduce((s, n) => s + n.value, 0);
  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${layout.W} ${height}`} style={{ width: '100%', minWidth: 760, height }}>
        {layout.paths.map((p) => (
          <path key={p.source + p.target} d={p.d} className="sankey-link" stroke={colorOf(nameOf(p.target))} strokeWidth={p.w}
            style={{ strokeOpacity: hover ? (p.source === hover || p.target === hover ? 0.5 : 0.06) : undefined }}>
            <title>{`${label(nameOf(p.source))} → ${label(nameOf(p.target))}: ${fmt(p.value)}명`}</title>
          </path>
        ))}
        {nodes.map((n) => {
          const p = layout.pos.get(n.id)!;
          return (
            <g key={n.id} onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(null)} style={{ cursor: 'pointer' }}>
              <rect x={p.x} y={p.y} width={layout.nodeW} height={p.h} rx={3} fill={colorOf(n.name)} />
              <text x={p.x + layout.nodeW + 6} y={p.y + Math.min(p.h / 2, 12) + 4} fontSize={12} fill="#333D4B" fontWeight={600}>
                {label(n.name)} <tspan fill="#8B95A1" fontWeight={500}>{pct(n.value / total, 0)}</tspan>
              </text>
              <title>{`${label(n.name)} · ${fmt(n.value)}명 (${pct(n.value / total)})`}</title>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function MiniBar({ value, max, color = 'var(--blue500)', label }: { value: number; max: number; color?: string; label?: ReactNode }) {
  return (
    <div className="flex center gap8">
      <div style={{ flex: 1, height: 6, background: 'var(--grey100)', borderRadius: 3 }}><div style={{ width: `${(value / Math.max(1, max)) * 100}%`, height: '100%', background: color, borderRadius: 3 }} /></div>
      {label && <span className="t7 tnum" style={{ width: 48, textAlign: 'right' }}>{label}</span>}
    </div>
  );
}
