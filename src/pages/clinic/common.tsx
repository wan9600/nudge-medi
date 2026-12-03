import { useState } from 'react';
import { useStore } from '../../store/store';
import { CATEGORIES, COUNTRIES, KIND_META } from '../../data/catalog';
import type { AcqChannel, ChannelKind } from '../../data/types';
import type { Filter, Range } from '../../engine/clinic';
import { rangeOf } from '../../engine/clinic';
import { Button, Chips, Field, Modal, Segmented, Switch, toast } from '../../components/ui';
import { fmt, uid, won } from '../../lib/util';

export type Preset = '30d' | '90d' | '180d' | '12m';
export function useRange(initial: Preset = '90d') {
  const [preset, setPreset] = useState<Preset>(initial);
  return { preset, setPreset, range: rangeOf(preset) as Range };
}
export function RangeChips({ value, onChange }: { value: Preset; onChange: (v: Preset) => void }) {
  return <Chips sm value={value} onChange={onChange} options={[{ value: '30d', label: '30일' }, { value: '90d', label: '90일' }, { value: '180d', label: '6개월' }, { value: '12m', label: '12개월' }]} />;
}
export function FilterBar({ f, onChange }: { f: Filter; onChange: (f: Filter) => void }) {
  return (
    <div className="flex gap8 wrap">
      <select className="select sm" style={{ width: 140 }} value={f.country ?? ''} onChange={(e) => onChange({ ...f, country: e.target.value || undefined })}>
        <option value="">모든 국가</option>{COUNTRIES.map((c) => <option key={c.name} value={c.name}>{c.flag} {c.name}</option>)}
      </select>
      <select className="select sm" style={{ width: 170 }} value={f.category ?? ''} onChange={(e) => onChange({ ...f, category: e.target.value || undefined })}>
        <option value="">모든 시술 분류</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
    </div>
  );
}

export const feeText = (c: AcqChannel) => (c.feeType === 'percent' ? `결제액의 ${c.feeRate}%` : c.feeType === 'perVisit' ? `내원 1건당 ${won(c.feeRate)}` : '수수료 없음');
export const signedWon = (v: number) => (v < 0 ? `−${won(-v)}` : won(v));

export function ChannelEditModal({ open, onClose, channel }: { open: boolean; onClose: () => void; channel: AcqChannel | null }) {
  const upsert = useStore((s) => s.upsert);
  const [c, setC] = useState<AcqChannel>(channel ?? { id: uid('ch-'), name: '', kind: 'agency', feeType: 'percent', feeRate: 20, monthlyCost: 0, discountRate: 0, feeOnRevisit: false, active: true, note: '' });
  const set = (p: Partial<AcqChannel>) => setC({ ...c, ...p });
  const isNew = !channel;
  return (
    <Modal open={open} onClose={onClose} title={isNew ? '유치 채널 추가' : `${channel?.name} 설정`} desc="수수료·고정비·할인 조건을 넣으면 채널별 기여이익을 자동으로 계산해요." width={600}
      footer={<><Button variant="grey" size="lg" onClick={onClose}>닫기</Button><Button size="lg" disabled={!c.name.trim()} onClick={() => { upsert('channels', c); toast(isNew ? '채널을 추가했어요' : '저장했어요. 모든 성과 수치에 바로 반영돼요'); onClose(); }}>저장하기</Button></>}>
      <Field label="채널 이름"><input className="input" value={c.name} placeholder="예: 에이전시 D · 베트남" onChange={(e) => set({ name: e.target.value })} /></Field>
      <Field label="채널 종류"><div className="flex gap6 wrap">{(Object.keys(KIND_META) as ChannelKind[]).map((k) => <button key={k} className={`chip sm ${c.kind === k ? 'active' : ''}`} onClick={() => set({ kind: k })}>{KIND_META[k].emoji} {KIND_META[k].label}</button>)}</div></Field>
      <Field label="수수료 방식" help={c.kind === 'agency' ? '외국인환자 유치 수수료는 의원 기준 진료비의 30%가 상한이라고 알려져 있어요. 계약서 기준으로 넣어주세요.' : undefined}>
        <Segmented value={c.feeType} onChange={(feeType) => set({ feeType })} options={[{ value: 'percent', label: '결제액의 %' }, { value: 'perVisit', label: '내원 건당 고정' }, { value: 'none', label: '없음' }]} />
      </Field>
      {c.feeType !== 'none' && <Field label={c.feeType === 'percent' ? '수수료율 (%)' : '건당 수수료 (원)'}><input className="input tnum" type="number" min={0} value={c.feeRate} onChange={(e) => set({ feeRate: Number(e.target.value) })} /></Field>}
      <div className="grid g2" style={{ gap: 12, marginTop: 20 }}>
        <Field label="월 고정비 (원)" help="광고비·인플루언서 비용·콘텐츠 제작비"><input className="input tnum" type="number" min={0} step={100000} value={c.monthlyCost} onChange={(e) => set({ monthlyCost: Number(e.target.value) })} /></Field>
        <Field label="평균 할인율 (%)" help="이 채널 환자에게 주는 할인"><input className="input tnum" type="number" min={0} max={100} value={c.discountRate} onChange={(e) => set({ discountRate: Number(e.target.value) })} /></Field>
      </div>
      <div className="flex between center mt20"><div><div className="t5 strong">재방문 매출에도 수수료가 붙어요</div><div className="t7 subtle">계약서에 재방문 수수료 조항이 있으면 켜주세요</div></div><Switch checked={c.feeOnRevisit} onChange={(feeOnRevisit) => set({ feeOnRevisit })} /></div>
      <Field label="메모"><input className="input" value={c.note} onChange={(e) => set({ note: e.target.value })} placeholder="계약 조건, 담당자 등" /></Field>
      <div className="box t7 muted mt16">예시: 결제 {won(1_000_000)}인 환자라면 할인 {fmt(c.discountRate)}% 적용 후 {won(1_000_000 * (1 - c.discountRate / 100))}, 수수료 {c.feeType === 'percent' ? won(1_000_000 * (1 - c.discountRate / 100) * c.feeRate / 100) : c.feeType === 'perVisit' ? won(c.feeRate) : '0원'}이 빠져요.</div>
    </Modal>
  );
}
