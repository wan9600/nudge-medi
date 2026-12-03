// 넛지 디자인 시스템 — 토스 스타일 기본 컴포넌트
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { create } from 'zustand';
import { Check, ChevronLeft, ChevronRight, CircleCheck, Info, TriangleExclamationPoint, X } from 'lucide-react';
import { Link } from 'react-router-dom';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

// ---------- Button ----------
type BtnVariant = 'primary' | 'weak' | 'grey' | 'white' | 'dark' | 'danger' | 'dangerWeak' | 'ghost';
interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BtnVariant; size?: 'sm' | 'md' | 'lg' | 'xl'; full?: boolean; icon?: ReactNode; iconOnly?: boolean; loading?: boolean;
}
export function Button({ variant = 'primary', size = 'md', full, icon, iconOnly, loading, className, children, disabled, ...rest }: BtnProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx('btn', `btn-${variant}`, size !== 'md' && `btn-${size}`, full && 'btn-full', iconOnly && 'icon-btn', className)}
    >
      {loading ? <span className="ai-typing"><span /><span /><span /></span> : <>{icon}{children}</>}
    </button>
  );
}

// ---------- Card ----------
export function Card({ title, sub, right, children, className, style, onClick, pad }: {
  title?: ReactNode; sub?: ReactNode; right?: ReactNode; children?: ReactNode; className?: string; style?: CSSProperties; onClick?: () => void; pad?: 0 | 16;
}) {
  return (
    <div className={cx('card', onClick && 'hover', pad === 0 && 'pad0', pad === 16 && 'pad16', className)} style={style} onClick={onClick}>
      {(title || right) && (
        <div className="card-head">
          <div className="grow"><div className="card-title">{title}</div>{sub && <div className="card-sub">{sub}</div>}</div>
          {right}
        </div>
      )}
      {children}
    </div>
  );
}

// ---------- Badge ----------
export type Tone = 'blue' | 'grey' | 'green' | 'red' | 'orange' | 'yellow' | 'purple' | 'teal' | 'dark';
export function Badge({ tone = 'grey', children, lg, dot }: { tone?: Tone; children: ReactNode; lg?: boolean; dot?: boolean }) {
  const dotColor: Record<string, string> = { green: 'var(--green500)', blue: 'var(--blue500)', red: 'var(--red500)', orange: 'var(--orange500)', grey: 'var(--grey400)' };
  return (
    <span className={cx('badge', `badge-${tone}`, lg && 'lg')}>
      {dot && <span className={cx('dot', tone === 'green' && 'pulse')} style={{ background: dotColor[tone] ?? 'currentColor', width: 6, height: 6 }} />}
      {children}
    </span>
  );
}

// ---------- Switch / Checkbox / Radio ----------
export function Switch({ checked, onChange, sm, disabled }: { checked: boolean; onChange: (v: boolean) => void; sm?: boolean; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={checked} disabled={disabled} className={cx('switch', checked && 'on', sm && 'sm')} onClick={(e) => { e.stopPropagation(); onChange(!checked); }} />;
}
export function Checkbox({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children?: ReactNode }) {
  return (
    <label className={cx('checkbox', checked && 'on')} onClick={(e) => { e.preventDefault(); onChange(!checked); }}>
      <span className="box-ic">{checked && <Check size={14} strokeWidth={3} />}</span>
      {children}
    </label>
  );
}
export function Radio({ checked, onChange, children }: { checked: boolean; onChange: () => void; children?: ReactNode }) {
  return (
    <label className={cx('checkbox', checked && 'on')} onClick={(e) => { e.preventDefault(); onChange(); }}>
      <span className={cx('radio-ic', checked && 'on')} />
      {children}
    </label>
  );
}

// ---------- Segmented / Tabs / Chips ----------
export function Segmented<T extends string | number>({ options, value, onChange, sm, white }: {
  options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; sm?: boolean; white?: boolean;
}) {
  return (
    <div className={cx('seg', sm && 'sm', white && 'white')}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" className={cx(o.value === value && 'active')} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}
export function Tabs<T extends string>({ items, value, onChange }: { items: { value: T; label: ReactNode; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="tabs">
      {items.map((t) => (
        <button key={t.value} className={cx('tab', t.value === value && 'active')} onClick={() => onChange(t.value)}>
          {t.label}{t.count !== undefined && <span className="subtle t6">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
export function Chips<T extends string>({ options, value, onChange, sm }: { options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; sm?: boolean }) {
  return (
    <div className="flex gap8 wrap">
      {options.map((o) => <button key={o.value} className={cx('chip', sm && 'sm', o.value === value && 'active')} onClick={() => onChange(o.value)}>{o.label}</button>)}
    </div>
  );
}

// ---------- Form ----------
export function Field({ label, help, children, right }: { label?: ReactNode; help?: ReactNode; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="field">
      {(label || right) && <div className="flex between center"><span className="label">{label}</span>{right}</div>}
      {children}
      {help && <span className="help">{help}</span>}
    </div>
  );
}
export function Slider({ value, onChange, min = 0, max = 100, step = 1 }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number }) {
  const pctv = ((value - min) / (max - min)) * 100;
  return <input type="range" className="range" min={min} max={max} step={step} value={value} style={{ ['--pct' as string]: `${pctv}%` }} onChange={(e) => onChange(Number(e.target.value))} />;
}
export function TagInput({ values, onChange, placeholder, options }: { values: string[]; onChange: (v: string[]) => void; placeholder?: string; options?: string[] }) {
  const [text, setText] = useState('');
  if (options) {
    return (
      <div className="flex gap6 wrap">
        {options.map((o) => {
          const on = values.includes(o);
          return <button key={o} type="button" className={cx('chip sm blue', on && 'active')} onClick={() => onChange(on ? values.filter((x) => x !== o) : [...values, o])}>{o}</button>;
        })}
      </div>
    );
  }
  const add = () => { const t = text.trim(); if (t && !values.includes(t)) onChange([...values, t]); setText(''); };
  return (
    <div className="flex gap6 wrap center" style={{ minHeight: 38 }}>
      {values.map((v) => <span key={v} className="tag">{v}<button type="button" onClick={() => onChange(values.filter((x) => x !== v))}><X size={12} /></button></span>)}
      <input className="input sm" style={{ width: 160, flex: 1, minWidth: 120 }} value={text} placeholder={placeholder ?? '입력 후 Enter'}
        onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } }} onBlur={add} />
    </div>
  );
}

// ---------- Choice card ----------
export function Choice({ selected, onClick, icon, title, desc, right, vertical }: { selected?: boolean; onClick?: () => void; icon?: ReactNode; title: ReactNode; desc?: ReactNode; right?: ReactNode; vertical?: boolean }) {
  return (
    <button type="button" className={cx('choice', selected && 'selected', vertical && 'vertical')} onClick={onClick}>
      {icon}
      <div className="grow">
        <div className="t4" style={{ color: 'var(--grey900)' }}>{title}</div>
        {desc && <div className="t6 subtle mt4" style={{ lineHeight: 1.5 }}>{desc}</div>}
      </div>
      {right ?? (!vertical && <CircleCheck className="choice-check" size={22} fill="var(--blue500)" color="#fff" />)}
    </button>
  );
}

// ---------- Icon box / list row ----------
export function IBox({ children, tone = 'blue', size }: { children: ReactNode; tone?: Tone | string; size?: 'sm' | 'lg' }) {
  return <div className={cx('ibox', tone, size)}>{children}</div>;
}
export function ListRow({ icon, title, desc, right, onClick, to, chevron }: { icon?: ReactNode; title: ReactNode; desc?: ReactNode; right?: ReactNode; onClick?: () => void; to?: string; chevron?: boolean }) {
  const inner = (
    <>
      {icon}
      <div className="grow"><div className="lrow-title ellipsis">{title}</div>{desc && <div className="lrow-desc ellipsis">{desc}</div>}</div>
      {(right || chevron) && <div className="lrow-right">{right}{chevron && <ChevronRight size={18} color="var(--grey400)" />}</div>}
    </>
  );
  if (to) return <Link to={to} className="lrow click">{inner}</Link>;
  return <div className={cx('lrow', onClick && 'click')} onClick={onClick}>{inner}</div>;
}

// ---------- Stat ----------
export function Stat({ label, value, unit, delta, deltaGood, sub, icon }: { label: ReactNode; value: ReactNode; unit?: string; delta?: number; deltaGood?: boolean; sub?: ReactNode; icon?: ReactNode }) {
  return (
    <div>
      <div className="stat-label">{icon}{label}</div>
      <div className="stat-value">{value}{unit && <span className="unit">{unit}</span>}</div>
      {(delta !== undefined || sub) && (
        <div className="flex gap8 center mt4">
          {delta !== undefined && Number.isFinite(delta) && (
            <span className={cx('delta', (deltaGood ?? true) ? (delta >= 0 ? 'good' : 'bad') : (delta >= 0 ? 'bad' : 'good'))}>
              {delta >= 0 ? '▲' : '▼'} {Math.abs(delta * 100).toFixed(1)}%
            </span>
          )}
          {sub && <span className="t6 subtle">{sub}</span>}
        </div>
      )}
    </div>
  );
}
export function CountUp({ value, format = (v) => Math.round(v).toLocaleString('ko-KR'), duration = 700 }: { value: number; format?: (v: number) => string; duration?: number }) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    // 백그라운드 탭이나 '동작 줄이기' 설정에서는 애니메이션 없이 바로 보여줘요
    if (document.hidden || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setV(value); from.current = value; return; }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / duration);
      const e = 1 - Math.pow(1 - k, 3);
      setV(a + (value - a) * e);
      if (k < 1) raf = requestAnimationFrame(tick); else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{format(v)}</>;
}

// ---------- Page header / empty / progress ----------
export function PageHeader({ title, desc, actions, back, badge }: { title: ReactNode; desc?: ReactNode; actions?: ReactNode; back?: { to: string; label: string }; badge?: ReactNode }) {
  return (
    <div className="page-head fade-in">
      <div className="grow">
        {back && <Link to={back.to} className="back-link"><ChevronLeft size={16} />{back.label}</Link>}
        <div className="flex center gap12 wrap"><h1 className="page-title">{title}</h1>{badge}</div>
        {desc && <p className="page-desc">{desc}</p>}
      </div>
      {actions && <div className="flex gap8 center wrap">{actions}</div>}
    </div>
  );
}
export function Empty({ emoji = '🫧', title, desc, action }: { emoji?: string; title: ReactNode; desc?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-emoji">{emoji}</div>
      <div className="empty-title">{title}</div>
      {desc && <div className="mt8">{desc}</div>}
      {action && <div className="mt20">{action}</div>}
    </div>
  );
}
export function Progress({ value, color }: { value: number; color?: string }) {
  return <div className="progress"><div style={{ width: `${Math.max(0, Math.min(100, value * 100))}%`, background: color }} /></div>;
}
export function Stepper({ steps, current }: { steps: { label: string; sub?: string }[]; current: number }) {
  return (
    <div className="stepper">
      {steps.map((s, i) => (
        <div key={s.label} className={cx('step', i < current && 'done', i === current && 'current')}>
          <div className="step-dot">{i < current ? <Check size={13} strokeWidth={3} /> : i + 1}</div>
          <div className="step-label">{s.label}</div>
          {s.sub && <div className="step-sub">{s.sub}</div>}
        </div>
      ))}
    </div>
  );
}
export function Banner({ tone = 'info', children, icon, action }: { tone?: 'info' | 'warn' | 'yellow'; children: ReactNode; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div className={cx('banner', tone)}>
      {icon ?? (tone === 'warn' ? <TriangleExclamationPoint size={20} /> : <Info size={20} />)}
      <div className="grow t5" style={{ lineHeight: 1.6 }}>{children}</div>
      {action}
    </div>
  );
}

// ---------- Modal / Drawer ----------
export function Modal({ open, onClose, title, desc, children, footer, width }: { open: boolean; onClose: () => void; title?: ReactNode; desc?: ReactNode; children?: ReactNode; footer?: ReactNode; width?: number }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={width ? { width: `min(${width}px, 100%)` } : undefined}>
        {title && <div className="modal-title">{title}</div>}
        {desc && <div className="modal-desc">{desc}</div>}
        {children && <div className={title ? 'mt24' : ''}>{children}</div>}
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
export function Drawer({ open, onClose, title, children, width }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; width?: number }) {
  if (!open) return null;
  return createPortal(
    <>
      <div className="overlay" style={{ background: 'rgba(0,0,0,.2)', zIndex: 799 }} onMouseDown={onClose} />
      <div className="drawer" style={width ? { width: `min(${width}px, 100vw)` } : undefined}>
        <div className="drawer-head"><div className="t3">{title}</div><Button variant="ghost" iconOnly size="sm" onClick={onClose}><X size={18} /></Button></div>
        <div className="drawer-body">{children}</div>
      </div>
    </>,
    document.body,
  );
}

// ---------- Toast ----------
interface ToastItem { id: number; msg: ReactNode; icon?: ReactNode }
const useToasts = create<{ items: ToastItem[] }>(() => ({ items: [] }));
let tid = 0;
export function toast(msg: ReactNode, icon: ReactNode = <CircleCheck size={20} fill="var(--green500)" color="#fff" />) {
  const id = ++tid;
  useToasts.setState((s) => ({ items: [...s.items.slice(-2), { id, msg, icon }] }));
  setTimeout(() => useToasts.setState((s) => ({ items: s.items.filter((t) => t.id !== id) })), 2600);
}
export function Toaster() {
  const items = useToasts((s) => s.items);
  return createPortal(<div className="toast-wrap">{items.map((t) => <div key={t.id} className="toast">{t.icon}{t.msg}</div>)}</div>, document.body);
}

// ---------- Confirm dialog (Promise 기반) ----------
interface ConfirmOpts { title: ReactNode; desc?: ReactNode; confirmText?: string; cancelText?: string; danger?: boolean }
const useConfirmStore = create<{ opts: ConfirmOpts | null; resolve?: (v: boolean) => void }>(() => ({ opts: null }));
export function confirmDialog(opts: ConfirmOpts): Promise<boolean> {
  return new Promise((resolve) => useConfirmStore.setState({ opts, resolve }));
}
export function ConfirmHost() {
  const { opts, resolve } = useConfirmStore();
  const close = (v: boolean) => { resolve?.(v); useConfirmStore.setState({ opts: null, resolve: undefined }); };
  return (
    <Modal open={!!opts} onClose={() => close(false)} title={opts?.title} desc={opts?.desc} width={420}
      footer={<>
        <Button variant="grey" size="lg" onClick={() => close(false)}>{opts?.cancelText ?? '닫기'}</Button>
        <Button variant={opts?.danger ? 'danger' : 'primary'} size="lg" onClick={() => close(true)}>{opts?.confirmText ?? '확인'}</Button>
      </>} />
  );
}

// ---------- Code block ----------
export function Code({ children, lang }: { children: string; lang?: string }) {
  const html = highlight(children, lang);
  return <div className="code-block" dangerouslySetInnerHTML={{ __html: html }} />;
}
function esc(s: string) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function highlight(src: string, lang?: string) {
  if (lang === 'json') return esc(src).replace(/("(?:[^"\\]|\\.)*")(\s*:)?/g, (_m, str, colon) => (colon ? `<span class="c-f">${str}</span>${colon}` : `<span class="c-s">${str}</span>`));
  // 한 번의 패스로 토큰화해서 생성한 span 안을 다시 건드리지 않도록 해요
  const re = /(\/\/[^\n]*)|('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`[^`]*`)|\b(import|from|const|let|await|async|if|else|return|new|val|fun|func|var|true|false|export|default|function|try|catch)\b/g;
  let out = '', last = 0;
  for (const m of src.matchAll(re)) {
    out += esc(src.slice(last, m.index));
    const cls = m[1] ? 'c-c' : m[2] ? 'c-s' : 'c-k';
    out += `<span class="${cls}">${esc(m[0])}</span>`;
    last = (m.index ?? 0) + m[0].length;
  }
  return out + esc(src.slice(last));
}
