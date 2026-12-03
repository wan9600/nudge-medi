import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash } from 'lucide-react';
import { useStore, logItem, ME } from '../../store/store';
import type { Experiment, Variant } from '../../data/types';
import { Badge, Button, Card, Checkbox, Choice, Field, IBox, Radio, Segmented, Slider, toast } from '../../components/ui';
import { ConditionEditor, CondChips } from '../../components/shared';
import { Q, Wizard } from '../../components/Wizard';
import { PLACE_LABEL, TYPE_LABEL } from './ExperimentList';
import { variantColor } from '../../components/charts';
import { uid } from '../../lib/util';

const STEPS = ['유형', '가설', '그룹', '대상', '지표', '확인'];

export default function ExperimentNew() {
  const nav = useNavigate();
  const s = useStore();
  const nextNum = Math.max(...s.experiments.map((e) => e.num)) + 1;
  const [step, setStep] = useState(0);
  const [e, setE] = useState<Experiment>({
    id: uid('e'), num: nextNum, key: '', name: '', hypothesis: '', type: 'ab', status: 'draft', place: 'landing',
    variants: [{ key: 'A', name: '기존안', weight: 50 }, { key: 'B', name: '새로운 안', weight: 50 }],
    traffic: 100, targeting: [], metricIds: ['m_inquiry'], primaryMetricId: 'm_inquiry', createdAt: Date.now(), owner: ME, tags: [],
    sim: { lifts: [0, 0.09, 0.04, -0.02], dailyUsers: 600, seed: Math.floor(Math.random() * 10000) }, history: [],
  });
  const set = (p: Partial<Experiment>) => setE({ ...e, ...p });
  const sumW = e.variants.reduce((a, v) => a + v.weight, 0);
  const keyOk = /^[a-z][a-z0-9_]{2,50}$/.test(e.key);
  const urlOk = e.type !== 'url' || e.variants.every((v) => /^https?:\/\/.+/.test(v.url ?? ''));
  const canNext = [true, !!e.name.trim() && keyOk, sumW === 100 && urlOk && e.variants.length >= 2, true, e.metricIds.length > 0, true][step];
  const setVariants = (variants: Variant[]) => set({ variants });
  const evenSplit = (n: number) => Array.from({ length: n }, (_, i) => Math.floor(100 / n) + (i < 100 % n ? 1 : 0));
  const addVariant = () => { const n = e.variants.length + 1; const w = evenSplit(n); setVariants([...e.variants, { key: String.fromCharCode(65 + e.variants.length), name: `새로운 안 ${n - 1}`, weight: 0, url: e.type === 'url' ? 'https://' : undefined }].map((v, i) => ({ ...v, weight: w[i] }))); };
  const finish = (start: boolean) => {
    const exp: Experiment = { ...e, status: start ? 'running' : 'draft', startAt: start ? Date.now() : undefined, history: [logItem(start ? '실험을 만들고 바로 시작했어요' : '실험을 만들었어요')] };
    s.upsert('experiments', exp);
    toast(start ? '실험을 시작했어요. 1시간마다 결과가 업데이트돼요' : '실험을 저장했어요');
    nav(`/experiments/${exp.id}`);
  };
  return (
    <Wizard step={step} total={STEPS.length} title={`새 실험 · ${STEPS[step]}`} dirty={!!e.name} onClose={() => nav('/experiments')} onBack={() => setStep(step - 1)}
      next={() => (step === STEPS.length - 1 ? finish(true) : setStep(step + 1))} nextDisabled={!canNext} nextLabel={step === STEPS.length - 1 ? '바로 시작하기' : '다음'}
      secondary={step === STEPS.length - 1 ? <Button variant="grey" size="xl" onClick={() => finish(false)}>준비 상태로 저장</Button> : undefined}>
      {step === 0 && (<>
        <Q title="어떤 실험을 할까요?" desc="실험 방식에 따라 트래픽을 나누는 방법이 달라요." />
        <div className="col gap12">
          <Choice selected={e.type === 'ab'} onClick={() => set({ type: 'ab' })} icon={<IBox tone="blue" size="lg">🧪</IBox>} title="A/B 테스트" desc="랜딩 구성·상담 응답·메시지를 나눠서 실험해요. 비율을 직접 정해요." />
          <Choice selected={e.type === 'url'} onClick={() => set({ type: 'url', place: 'landing', variants: e.variants.map((v, i) => ({ ...v, url: v.url ?? (i ? 'https://demo-clinic.example/ja/v2' : 'https://demo-clinic.example/ja') })) })} icon={<IBox tone="teal" size="lg">🔗</IBox>} title="URL 테스트" desc="나라별 랜딩 페이지를 두 개 만들어두고 URL만 넣으면 방문자를 나눠 보내요." />
          <Choice selected={e.type === 'mab'} onClick={() => set({ type: 'mab' })} icon={<IBox tone="purple" size="lg">🎰</IBox>} title="MAB (자동 최적화)" desc="반응이 좋은 쪽에 자동으로 더 많이 보내요. 환자 수가 적을 때 빠르게 결정하기 좋아요." />
        </div>
        {e.type !== 'url' && <div className="mt24"><Field label="어디에서 실험하나요?"><Segmented value={e.place} onChange={(place) => set({ place, metricIds: [place === 'landing' ? 'm_inquiry' : place === 'consult' ? 'm_booking' : 'm_reply'], primaryMetricId: place === 'landing' ? 'm_inquiry' : place === 'consult' ? 'm_booking' : 'm_reply' })} options={[{ value: 'landing', label: '랜딩 페이지' }, { value: 'consult', label: '상담 응답' }, { value: 'message', label: '메시지' }]} /></Field></div>}
      </>)}
      {step === 1 && (<>
        <Q title="어떤 가설을 검증할까요?" desc="가설을 적어두면 결과를 해석하고 팀에 공유하기 쉬워요." />
        <Field label="실험 이름"><input className="input" autoFocus value={e.name} placeholder="예: 장바구니 버튼 문구 개선" onChange={(x) => set({ name: x.target.value })} /></Field>
        <Field label="실험 키" help={e.key && !keyOk ? '영어 소문자로 시작하고 소문자·숫자·_만 쓸 수 있어요 (3자 이상)' : 'SDK에서 이 키로 그룹을 받아요'}>
          <input className={`input mono ${e.key && !keyOk ? 'error' : ''}`} value={e.key} placeholder="cart_button_copy" onChange={(x) => set({ key: x.target.value.toLowerCase() })} />
        </Field>
        <Field label="가설"><textarea className="textarea" value={e.hypothesis} placeholder="~를 바꾸면, ~때문에, ~지표가 오를 거예요" onChange={(x) => set({ hypothesis: x.target.value })} /></Field>
      </>)}
      {step === 2 && (<>
        <Q title={e.type === 'url' ? '비교할 URL을 입력해주세요' : '그룹을 어떻게 나눌까요?'} desc={e.type === 'mab' ? 'MAB는 처음엔 정한 비율로 시작하고, 이후 성과에 따라 자동으로 조정돼요.' : 'A그룹이 비교 기준(대조군)이에요. 비율의 합은 100%여야 해요.'} />
        <div className="col gap12">
          {e.variants.map((v, i) => (
            <Card key={v.key} pad={16} style={{ boxShadow: 'none', border: '1px solid var(--grey200)' }}>
              <div className="flex center gap12">
                <span className="ibox sm" style={{ background: variantColor(v.key), color: '#fff', fontWeight: 800 }}>{v.key}</span>
                <input className="input sm grow" value={v.name} onChange={(x) => setVariants(e.variants.map((y, j) => (j === i ? { ...y, name: x.target.value } : y)))} />
                <div className="input-wrap" style={{ width: 100 }}><input className="input sm tnum" type="number" min={0} max={100} value={v.weight} onChange={(x) => setVariants(e.variants.map((y, j) => (j === i ? { ...y, weight: Number(x.target.value) } : y)))} /><span className="input-suffix">%</span></div>
                {i > 1 && <Button variant="ghost" size="sm" iconOnly onClick={() => { const rest = e.variants.filter((_, j) => j !== i); const w = evenSplit(rest.length); setVariants(rest.map((y, j) => ({ ...y, key: String.fromCharCode(65 + j), weight: w[j] }))); }}><Trash size={15} /></Button>}
              </div>
              {e.type === 'url' && <input className={`input sm mt12 mono ${v.url && !/^https?:\/\/.+/.test(v.url) ? 'error' : ''}`} placeholder="https://" value={v.url ?? ''} onChange={(x) => setVariants(e.variants.map((y, j) => (j === i ? { ...y, url: x.target.value } : y)))} />}
            </Card>
          ))}
          <div className="flex gap8 center">
            <Button variant="weak" size="sm" icon={<Plus size={15} />} disabled={e.variants.length >= 5} onClick={addVariant}>그룹 추가하기</Button>
            <Button variant="grey" size="sm" onClick={() => { const w = evenSplit(e.variants.length); setVariants(e.variants.map((v, i) => ({ ...v, weight: w[i] }))); }}>균등하게 나누기</Button>
            <span className="grow" /><span className={`t5 strong ${sumW === 100 ? 'green' : 'red'}`}>합계 {sumW}%</span>
          </div>
          <div style={{ display: 'flex', height: 14, borderRadius: 7, overflow: 'hidden', gap: 2 }}>{e.variants.map((v) => <div key={v.key} style={{ width: `${v.weight}%`, background: variantColor(v.key) }} />)}</div>
        </div>
      </>)}
      {step === 3 && (<>
        <Q title="누구를 대상으로 실험할까요?" desc="타겟 조건과 실험에 참여할 사용자 비율을 정해요. 대상이 아닌 사용자는 A그룹을 봐요." />
        <Field label={<>실험 트래픽 <span className="blue">{e.traffic}%</span></>} help="전체 대상 중 이 비율만 실험에 참여해요"><Slider value={e.traffic} onChange={(traffic) => set({ traffic })} step={5} /></Field>
        <Field label="타겟 조건" help="예: 국가가 일본인 방문자만"><ConditionEditor conds={e.targeting} onChange={(targeting) => set({ targeting })} /></Field>
      </>)}
      {step === 4 && (<>
        <Q title="어떤 지표로 판단할까요?" desc="주요 지표 하나로 승패를 정하고, 보조 지표로 부작용이 없는지 확인해요." />
        <div className="col gap8">
          {s.metrics.map((m) => {
            const on = e.metricIds.includes(m.id);
            return (
              <div key={m.id} className={`choice ${on ? 'selected' : ''}`} style={{ padding: 14 }}>
                <Checkbox checked={on} onChange={(v) => { const ids = v ? [...e.metricIds, m.id] : e.metricIds.filter((x) => x !== m.id); set({ metricIds: ids, primaryMetricId: ids.includes(e.primaryMetricId) ? e.primaryMetricId : ids[0] ?? '' }); }}>
                  <div><div className="t5 strong">{m.name}</div><div className="t7 subtle">{m.desc}</div></div>
                </Checkbox>
                <span className="grow" />
                {on && <Radio checked={e.primaryMetricId === m.id} onChange={() => set({ primaryMetricId: m.id })}><span className="t6">주요 지표</span></Radio>}
              </div>
            );
          })}
        </div>
      </>)}
      {step === 5 && (<>
        <Q title="이대로 실험을 시작할까요?" desc="시작하면 1시간마다 결과가 업데이트돼요. 진행 중에도 트래픽과 타겟을 바꿀 수 있어요." />
        <Card style={{ boxShadow: 'none', border: '1px solid var(--grey200)' }}>
          <dl className="kv">
            <dt>실험</dt><dd>#{e.num} {e.name}</dd>
            <dt>유형</dt><dd><Badge tone="blue">{TYPE_LABEL[e.type]}</Badge> <Badge>{PLACE_LABEL[e.place]}</Badge></dd>
            <dt>실험 키</dt><dd className="mono">{e.key}</dd>
            <dt>그룹</dt><dd>{e.variants.map((v) => `${v.key} ${v.name} (${v.weight}%)`).join(' · ')}</dd>
            <dt>트래픽</dt><dd>{e.traffic}%</dd>
            <dt>타겟</dt><dd><CondChips conds={e.targeting} /></dd>
            <dt>주요 지표</dt><dd>{s.metrics.find((m) => m.id === e.primaryMetricId)?.name}</dd>
            <dt>보조 지표</dt><dd>{e.metricIds.filter((x) => x !== e.primaryMetricId).map((x) => s.metrics.find((m) => m.id === x)?.name).join(', ') || '-'}</dd>
          </dl>
        </Card>
      </>)}
    </Wizard>
  );
}
