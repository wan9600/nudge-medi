import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useStore } from '../../store/store';
import type { Metric, MetricType } from '../../data/types';
import { evLabel } from '../../data/catalog';
import { Badge, Button, Card, Choice, Field, IBox, Modal, PageHeader, toast } from '../../components/ui';
import { CondChips, ConditionEditor, EventSelect } from '../../components/shared';
import { uid } from '../../lib/util';

const TYPES: { value: MetricType; label: string; emoji: string; desc: string; ex: string }[] = [
  { value: 'conversion', label: '전환율', emoji: '🎯', desc: '이벤트를 한 사용자 비율', ex: '예: 구매 전환율' },
  { value: 'count', label: '평균 발생 횟수', emoji: '🔢', desc: '사용자 1명당 평균 이벤트 수', ex: '예: 인당 평균 구매 건수' },
  { value: 'value', label: '평균 값', emoji: '💰', desc: '이벤트 속성 값의 사용자 평균', ex: '예: 인당 평균 구매 금액' },
  { value: 'retention', label: '리텐션', emoji: '🔁', desc: '일정 기간 안에 다시 한 비율', ex: '예: 7일 내 재구매율' },
  { value: 'funnel', label: '퍼널', emoji: '🔻', desc: '정해진 순서대로 끝까지 간 비율', ex: '예: 노출 → 장바구니 → 구매' },
];
const tone = (t: MetricType) => ({ conversion: 'blue', count: 'teal', value: 'green', retention: 'purple', funnel: 'orange' } as const)[t];

export default function Metrics() {
  const metrics = useStore((s) => s.metrics);
  const exps = useStore((s) => s.experiments);
  const upsert = useStore((s) => s.upsert);
  const blank = (): Metric => ({ id: uid('m_'), name: '', type: 'conversion', event: 'purchase', desc: '', filters: [], createdAt: Date.now(), steps: ['view_product', 'add_to_cart', 'purchase'], days: 7, prop: 'amount', sim: { base: 0.1 } });
  const [m, setM] = useState<Metric | null>(null);
  const set = (p: Partial<Metric>) => m && setM({ ...m, ...p });
  return (
    <div>
      <PageHeader title="지표 관리" desc="비즈니스 니즈에 맞는 목표 지표를 정의하고, 여러 실험에서 똑같은 기준으로 재사용해요."
        actions={<Button icon={<Plus size={16} />} onClick={() => setM(blank())}>지표 만들기</Button>} />
      <div className="grid g3">
        {metrics.map((x) => {
          const used = exps.filter((e) => e.metricIds.includes(x.id)).length;
          const t = TYPES.find((y) => y.value === x.type)!;
          return (
            <Card key={x.id} onClick={() => setM(x)}>
              <div className="flex center gap12"><IBox tone={tone(x.type)}>{t.emoji}</IBox><div className="grow"><div className="t4">{x.name}</div><Badge tone={tone(x.type)}>{t.label}</Badge></div></div>
              <div className="t6 muted mt12" style={{ minHeight: 40 }}>{x.desc}</div>
              <div className="divider" />
              <div className="flex between t6"><span className="subtle">{x.type === 'funnel' ? x.steps?.map(evLabel).join(' → ') : evLabel(x.event)}</span><span className="subtle">실험 {used}개에서 사용</span></div>
              {x.filters.length > 0 && <div className="mt8"><CondChips conds={x.filters} /></div>}
            </Card>
          );
        })}
      </div>
      <Modal open={!!m} onClose={() => setM(null)} title={m && metrics.some((x) => x.id === m.id) ? '지표 수정하기' : '새 지표 만들기'} width={640}
        footer={<><Button variant="grey" size="lg" onClick={() => setM(null)}>닫기</Button><Button size="lg" disabled={!m?.name.trim()} onClick={() => { if (m) { upsert('metrics', m); toast('지표를 저장했어요'); setM(null); } }}>저장하기</Button></>}>
        {m && (<>
          <Field label="지표 유형">
            <div className="grid g2" style={{ gap: 8 }}>{TYPES.map((t) => <Choice key={t.value} selected={m.type === t.value} onClick={() => set({ type: t.value })} icon={<span style={{ fontSize: 20 }}>{t.emoji}</span>} title={t.label} desc={`${t.desc} · ${t.ex}`} />)}</div>
          </Field>
          <Field label="지표 이름"><input className="input" value={m.name} onChange={(e) => set({ name: e.target.value })} placeholder="예: 멤버십 회원 구매 전환율" /></Field>
          <Field label="설명"><input className="input" value={m.desc} onChange={(e) => set({ desc: e.target.value })} /></Field>
          {m.type === 'funnel' ? (
            <Field label="퍼널 단계">{m.steps!.map((s, i) => <EventSelect key={i} value={s} onChange={(v) => set({ steps: m.steps!.map((y, j) => (j === i ? v : y)) })} className="select sm" />)}
              <Button variant="weak" size="sm" onClick={() => set({ steps: [...m.steps!, 'purchase'] })}>단계 추가</Button></Field>
          ) : (
            <Field label="이벤트"><EventSelect value={m.event} onChange={(v) => set({ event: v })} /></Field>
          )}
          {m.type === 'value' && <Field label="값으로 쓸 속성"><input className="input mono" value={m.prop ?? ''} onChange={(e) => set({ prop: e.target.value })} placeholder="amount" /></Field>}
          {m.type === 'retention' && <Field label="기간 (일)"><input className="input" type="number" value={m.days} onChange={(e) => set({ days: Number(e.target.value) })} /></Field>}
          <Field label="사용자 조건" help="특정 조건의 사용자만 대상으로 측정해요 (예: 멤버십 회원)"><ConditionEditor conds={m.filters} onChange={(filters) => set({ filters })} /></Field>
        </>)}
      </Modal>
    </div>
  );
}
