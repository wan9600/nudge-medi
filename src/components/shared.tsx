import type { ReactNode } from 'react';
import { Plus, Trash } from 'lucide-react';
import { attrDef, EVENTS, evLabel, OP_LABEL, opsFor, USER_ATTRS } from '../data/catalog';
import type { CampaignStatus, Condition, ExpStatus, Op } from '../data/types';
import { Badge, Button, TagInput } from './ui';

export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-label="넛지">
      <rect width="32" height="32" rx="9" fill="#3182F6" />
      <path d="M10 21.5V10.5l12 11V10.5" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="22" cy="10.5" r="2.4" fill="#FFC342" />
    </svg>
  );
}

export function ExpStatusBadge({ s }: { s: ExpStatus }) {
  const m: Record<ExpStatus, [string, 'green' | 'grey' | 'orange' | 'blue']> = { draft: ['준비 중', 'grey'], running: ['진행 중', 'green'], paused: ['일시정지', 'orange'], completed: ['종료', 'blue'] };
  return <Badge tone={m[s][1]} dot={s === 'running'}>{m[s][0]}</Badge>;
}
export function CampaignStatusBadge({ s }: { s: CampaignStatus }) {
  const m: Record<CampaignStatus, [string, 'green' | 'grey' | 'orange' | 'blue' | 'purple']> = { draft: ['작성 중', 'grey'], scheduled: ['예약됨', 'purple'], running: ['진행 중', 'green'], paused: ['일시정지', 'orange'], completed: ['종료', 'blue'] };
  return <Badge tone={m[s][1]} dot={s === 'running'}>{m[s][0]}</Badge>;
}

export function condText(c: Condition) {
  const d = attrDef(c.attr);
  const name = d?.label ?? c.attr;
  if (c.op === 'is_true') return `${name} = 예`;
  if (c.op === 'is_false') return `${name} = 아니오`;
  if (c.op === 'gte' || c.op === 'ver_gte') return `${name} ≥ ${c.values[0]}`;
  if (c.op === 'lte' || c.op === 'ver_lte') return `${name} ≤ ${c.values[0]}`;
  return `${name} ${c.op === 'not_in' ? '≠' : c.op === 'contains' ? '∋' : '='} ${c.values.join(', ')}`;
}
export function CondChips({ conds, empty = '모든 사용자' }: { conds: Condition[]; empty?: string }) {
  if (!conds.length) return <span className="subtle t6">{empty}</span>;
  return <span className="flex gap6 wrap">{conds.map((c, i) => <Badge key={i} tone="blue">{condText(c)}</Badge>)}</span>;
}

/** 조건 한 줄 편집 */
export function ConditionRow({ c, onChange, onRemove }: { c: Condition; onChange: (c: Condition) => void; onRemove: () => void }) {
  const def = attrDef(c.attr) ?? USER_ATTRS[0];
  const ops = opsFor(def.type);
  const needsValue = !(c.op === 'is_true' || c.op === 'is_false');
  const single = c.op === 'gte' || c.op === 'lte' || c.op === 'ver_gte' || c.op === 'ver_lte';
  return (
    <div className="flex gap8 wrap center" style={{ padding: '10px 12px', background: 'var(--grey50)', borderRadius: 12 }}>
      <select className="select sm" style={{ width: 170 }} value={c.attr} onChange={(e) => { const d = attrDef(e.target.value)!; onChange({ attr: d.key, op: opsFor(d.type)[0], values: [] }); }}>
        {[...new Set(USER_ATTRS.map((a) => a.group))].map((g) => (
          <optgroup key={g} label={g}>{USER_ATTRS.filter((a) => a.group === g).map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}</optgroup>
        ))}
      </select>
      <select className="select sm" style={{ width: 150 }} value={c.op} onChange={(e) => onChange({ ...c, op: e.target.value as Op })}>
        {ops.map((o) => <option key={o} value={o}>{OP_LABEL[o]}</option>)}
      </select>
      <div className="grow" style={{ minWidth: 180 }}>
        {needsValue && (single
          ? <input className="input sm" value={c.values[0] ?? ''} placeholder={def.type === 'version' ? '예: 3.4.0' : '값 입력'} onChange={(e) => onChange({ ...c, values: [e.target.value] })} />
          : <TagInput values={c.values} options={def.options} onChange={(values) => onChange({ ...c, values })} />)}
      </div>
      <Button variant="ghost" size="sm" iconOnly onClick={onRemove} aria-label="조건 삭제"><Trash size={16} /></Button>
    </div>
  );
}

export function ConditionEditor({ conds, onChange, addLabel = '조건 추가하기', joiner = '그리고' }: { conds: Condition[]; onChange: (c: Condition[]) => void; addLabel?: string; joiner?: ReactNode }) {
  return (
    <div className="col gap8">
      {conds.map((c, i) => (
        <div key={i} className="col gap8">
          {i > 0 && <span className="t7 subtle" style={{ paddingLeft: 12 }}>{joiner}</span>}
          <ConditionRow c={c} onChange={(nc) => onChange(conds.map((x, j) => (j === i ? nc : x)))} onRemove={() => onChange(conds.filter((_, j) => j !== i))} />
        </div>
      ))}
      <div><Button variant="weak" size="sm" icon={<Plus size={16} />} onClick={() => onChange([...conds, { attr: 'os', op: 'in', values: [] }])}>{addLabel}</Button></div>
    </div>
  );
}

export function EventSelect({ value, onChange, className = 'select', style, allowEmpty }: { value: string; onChange: (v: string) => void; className?: string; style?: React.CSSProperties; allowEmpty?: string }) {
  return (
    <select className={className} style={style} value={value} onChange={(e) => onChange(e.target.value)}>
      {allowEmpty !== undefined && <option value="">{allowEmpty}</option>}
      {EVENTS.map((e) => <option key={e} value={e}>{evLabel(e)} · {e}</option>)}
    </select>
  );
}

export function SectionTitle({ children, right, desc }: { children: ReactNode; right?: ReactNode; desc?: ReactNode }) {
  return (
    <div className="flex between center gap12 mb16 mt32 wrap">
      <div><div className="section-title">{children}</div>{desc && <div className="t6 subtle mt4">{desc}</div>}</div>
      {right}
    </div>
  );
}
