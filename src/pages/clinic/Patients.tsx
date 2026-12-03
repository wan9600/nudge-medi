import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { useStore } from '../../store/store';
import { dataNow, patients, reachableBy, type PV } from '../../engine/clinic';
import { matchAll } from '../../engine/match';
import { CATEGORIES, CHANNELS, COUNTRIES, MESSENGER_LABEL, countryDef, flagOf } from '../../data/catalog';
import type { Patient, Stage } from '../../data/types';
import { Badge, Banner, Button, Card, Checkbox, Chips, Empty, Field, Modal, PageHeader, Stat, Stepper, toast, type Tone } from '../../components/ui';
import { DAY, dateFull, dateTime, fmt, timeAgo, won } from '../../lib/util';

const STAGE_TONE: Record<Stage, Tone> = { inquiry: 'grey', consult: 'teal', booking: 'purple', visit: 'blue', payment: 'green' };
const lastActivity = (p: PV) => Math.max(p.inquiryAt, p.consultAt ?? 0, p.bookingAt ?? 0, p.lastVisitAt ?? 0);

function RegisterModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore();
  const nav = useNavigate();
  const [p, setP] = useState({ name: '', country: '일본', channelId: s.channels[0].id, linkCode: '', category: CATEGORIES[0], interpreter: true, marketingConsent: false, note: '' });
  return (
    <Modal open={open} onClose={onClose} title="새 문의 등록" desc="상담 인박스와 연동하기 전까지는 여기서 직접 등록해요. 시술 상세 대신 분류만 저장해요." width={560}
      footer={<><Button variant="grey" size="lg" onClick={onClose}>닫기</Button><Button size="lg" disabled={!p.name.trim()} onClick={() => {
        const cd = countryDef(p.country)!;
        const id = `P-${String(300001 + s.extraPatients.length)}`;
        const np: Patient = { id, name: p.name.trim(), gender: '여성', ageGroup: '30대', country: p.country, language: cd.language, messenger: cd.messenger, channelId: p.channelId, linkCode: p.linkCode || 'DIRECT', category: p.category, inquiryAt: Date.now(), visits: [], noShow: false, interpreter: p.interpreter, marketingConsent: p.marketingConsent, note: p.note, manual: true };
        s.upsert('extraPatients', np); toast('문의를 등록했어요'); onClose(); nav(`/patients/${id}`);
      }}>등록하기</Button></>}>
      <div className="grid g2" style={{ gap: 12 }}>
        <Field label="이름 (여권 영문)"><input className="input" value={p.name} placeholder="Sato Yui" onChange={(e) => setP({ ...p, name: e.target.value })} /></Field>
        <Field label="국가"><select className="select" value={p.country} onChange={(e) => setP({ ...p, country: e.target.value })}>{COUNTRIES.map((c) => <option key={c.name} value={c.name}>{c.flag} {c.name}</option>)}</select></Field>
      </div>
      <div className="grid g2" style={{ gap: 12, marginTop: 20 }}>
        <Field label="유입 채널"><select className="select" value={p.channelId} onChange={(e) => setP({ ...p, channelId: e.target.value })}>{s.channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="예약 코드 (있으면)"><select className="select" value={p.linkCode} onChange={(e) => setP({ ...p, linkCode: e.target.value })}><option value="">없음</option>{s.links.filter((l) => l.channelId === p.channelId).map((l) => <option key={l.id} value={l.code}>{l.code}</option>)}</select></Field>
      </div>
      <Field label="관심 시술 분류"><select className="select" value={p.category} onChange={(e) => setP({ ...p, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
      <div className="flex gap20 mt20 wrap"><Checkbox checked={p.interpreter} onChange={(interpreter) => setP({ ...p, interpreter })}>통역 필요</Checkbox><Checkbox checked={p.marketingConsent} onChange={(marketingConsent) => setP({ ...p, marketingConsent })}>마케팅 메시지 수신 동의</Checkbox></div>
      <div className="t7 subtle mt12">메신저는 국가에 맞춰 자동으로 정해져요 ({MESSENGER_LABEL[countryDef(p.country)!.messenger]}).</div>
    </Modal>
  );
}

export default function Patients() {
  const s = useStore();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [q, setQ] = useState('');
  const [stage, setStage] = useState<string>(sp.get('stage') ?? 'all');
  const [country, setCountry] = useState('');
  const [channel, setChannel] = useState('');
  const [limit, setLimit] = useState(40);
  const [reg, setReg] = useState(false);
  const all = useMemo(() => patients(), [s.patientOverrides, s.extraPatients, s.channels]);
  const list = useMemo(() => all.filter((p) => (stage === 'all' || (stage === 'visit' ? p.visitCount > 0 : p.stage === stage)) && (!country || p.country === country) && (!channel || p.channelId === channel)
    && (!q || (p.name + p.id + p.linkCode).toLowerCase().includes(q.toLowerCase()))).sort((a, b) => lastActivity(b) - lastActivity(a)), [all, stage, country, channel, q]);
  return (
    <div>
      <PageHeader title="환자" desc="문의부터 재방문까지 외국인 환자 한 명 한 명의 흐름을 봐요. 진료 기록이 아니라 유치·관리에 필요한 정보만 다뤄요."
        actions={<Button icon={<Plus size={16} />} onClick={() => setReg(true)}>문의 등록</Button>} />
      <Card>
        <div className="flex gap12 wrap center mb16">
          <div className="input-wrap" style={{ width: 260, maxWidth: '100%' }}><Search size={16} /><input className="input sm" placeholder="이름, 환자 ID, 예약 코드" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <Chips sm value={stage} onChange={setStage} options={[{ value: 'all', label: '전체' }, { value: 'inquiry', label: '문의' }, { value: 'consult', label: '상담' }, { value: 'booking', label: '예약' }, { value: 'visit', label: '내원·결제' }]} />
          <select className="select sm" style={{ width: 130 }} value={country} onChange={(e) => setCountry(e.target.value)}><option value="">모든 국가</option>{COUNTRIES.map((c) => <option key={c.name} value={c.name}>{c.flag} {c.name}</option>)}</select>
          <select className="select sm" style={{ width: 190 }} value={channel} onChange={(e) => setChannel(e.target.value)}><option value="">모든 채널</option>{s.channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <span className="grow" /><span className="t6 subtle">{fmt(list.length)}명</span>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>환자</th><th>국가 · 메신저</th><th>유입</th><th>시술 분류</th><th>단계</th><th className="num">누적 결제</th><th>최근 활동</th></tr></thead>
            <tbody>
              {list.slice(0, limit).map((p) => (
                <tr key={p.id} className="click" onClick={() => nav(`/patients/${p.id}`)}>
                  <td><div className="strong">{p.name}</div><div className="t7 subtle">{p.id}{p.manual ? ' · 직접 등록' : ''}</div></td>
                  <td>{flagOf(p.country)} {p.country}<div className="t7 subtle">{MESSENGER_LABEL[p.messenger]}{p.interpreter ? ' · 통역' : ''}</div></td>
                  <td><div className="t6">{p.channelName}</div><div className="mono t7 subtle">{p.linkCode}</div></td>
                  <td className="t6">{p.category}</td>
                  <td><Badge tone={p.noShow ? 'red' : STAGE_TONE[p.stage]}>{p.noShow ? '노쇼' : p.upcoming ? `예약 · ${dateFull(p.visitPlannedAt!).slice(5)}` : p.visitCount > 1 ? `재방문 ${p.visitCount - 1}회` : p.stageLabel}</Badge></td>
                  <td className="num">{p.totalPaid ? won(p.totalPaid) : '-'}</td>
                  <td className="muted t6">{timeAgo(lastActivity(p))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {list.length > limit && <Button variant="grey" full className="mt16" onClick={() => setLimit(limit + 40)}>더 보기</Button>}
        {!list.length && <Empty emoji="🔍" title="조건에 맞는 환자가 없어요" />}
      </Card>
      {reg && <RegisterModal open onClose={() => setReg(false)} />}
    </div>
  );
}

export function PatientDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const s = useStore();
  const p = useMemo(() => patients().find((x) => x.id === id), [id, s.patientOverrides, s.extraPatients, s.channels]);
  const [visitModal, setVisitModal] = useState(false);
  const [amount, setAmount] = useState('1000000');
  const [cat, setCat] = useState(CATEGORIES[0]);
  const [bookDate, setBookDate] = useState(new Date(dataNow() + 14 * DAY).toISOString().slice(0, 10));
  const received = useMemo(() => {
    if (!p) return [];
    const ctx = p as unknown as Record<string, unknown>;
    return s.campaigns.filter((c) => (c.status === 'running' || c.status === 'completed') && c.channel !== 'webhook' && reachableBy(c.channel, p))
      .filter((c) => (c.audience.type === 'conditions' ? matchAll(ctx, c.audience.conditions ?? []) : c.audience.type === 'cohort' ? matchAll(ctx, s.segments.find((g) => g.id === c.audience.cohortId)?.conditions ?? [{ attr: 'x', op: 'in', values: ['never'] }]) : true))
      .filter((c) => (c.delivery.trigger?.event === 'visit' ? p.visitCount > 0 : c.delivery.trigger?.event === 'booking' ? !!p.bookingAt : true)).slice(0, 5);
  }, [p, s.campaigns, s.segments]);
  if (!p) return <Empty emoji="🤔" title="환자를 찾을 수 없어요" action={<Button onClick={() => nav('/patients')}>목록으로</Button>} />;
  const stageIdx = ['inquiry', 'consult', 'booking', 'visit', 'payment'].indexOf(p.stage);
  const set = (patch: Partial<Patient>, msg: string) => { s.overridePatient(p.id, patch); toast(msg); };
  return (
    <div>
      <PageHeader back={{ to: '/patients', label: '환자' }} title={<span className="flex center gap12"><span style={{ fontSize: 34 }}>{flagOf(p.country)}</span>{p.name}</span>}
        desc={`${p.id} · ${p.country} · ${p.language} · ${p.gender} · ${p.ageGroup}`}
        badge={<Badge tone={p.noShow ? 'red' : STAGE_TONE[p.stage]} lg>{p.noShow ? '노쇼' : p.stageLabel}</Badge>}
        actions={<>
          {p.stage === 'inquiry' && <Button variant="white" onClick={() => set({ consultAt: Date.now() }, '상담 완료로 표시했어요')}>상담 완료</Button>}
          {(p.stage === 'inquiry' || p.stage === 'consult') && <div className="flex gap6 center"><input className="input sm" type="date" style={{ width: 150 }} value={bookDate} onChange={(e) => setBookDate(e.target.value)} /><Button variant="white" onClick={() => set({ consultAt: p.consultAt ?? Date.now(), bookingAt: Date.now(), visitPlannedAt: new Date(`${bookDate}T14:00:00`).getTime() }, '예약을 확정했어요. 예약 확정 메시지가 자동으로 나가요')}>예약 확정</Button></div>}
          {p.upcoming && <Button variant="dangerWeak" onClick={() => set({ noShow: true }, '노쇼로 표시했어요')}>노쇼</Button>}
          <Button onClick={() => { setCat(p.category); setVisitModal(true); }}>내원·결제 입력</Button>
        </>} />
      <Card className="mb16">
        <Stepper current={p.stage === 'payment' ? 5 : stageIdx} steps={[
          { label: '문의', sub: dateFull(p.inquiryAt) }, { label: '상담', sub: p.consultAt ? dateFull(p.consultAt) : '-' },
          { label: '예약', sub: p.bookingAt ? dateFull(p.bookingAt) : '-' }, { label: '내원', sub: p.firstVisitAt ? dateFull(p.firstVisitAt) : p.visitPlannedAt ? `${dateFull(p.visitPlannedAt)} 예정` : '-' },
          { label: '결제', sub: p.totalPaid ? won(p.totalPaid) : '-' },
        ]} />
      </Card>
      <div className="grid g4">
        <Card><Stat label="내원 횟수" value={fmt(p.visitCount)} unit="회" sub={p.visitCount > 1 ? `재방문 ${p.visitCount - 1}회` : undefined} /></Card>
        <Card><Stat label="누적 결제" value={won(p.totalPaid)} /></Card>
        <Card><Stat label="유입 채널" value={<span className="t4">{p.channelName}</span>} sub={<span className="mono">{p.linkCode}</span>} /></Card>
        <Card><Stat label="마지막 내원" value={p.lastVisitAt ? timeAgo(p.lastVisitAt) : '-'} sub={p.daysSinceLastVisit !== null && p.daysSinceLastVisit >= 90 ? '재방문 안내 시기예요' : undefined} /></Card>
      </div>
      <div className="grid g-main-side mt16">
        <div className="col gap16">
          <Card title="내원 기록">
            {p.visits.length ? (
              <table className="table"><thead><tr><th>일시</th><th>시술 분류</th><th>구분</th><th className="num">결제액</th></tr></thead>
                <tbody>{[...p.visits].reverse().map((v, i) => <tr key={i}><td>{dateTime(v.at)}</td><td>{v.category}</td><td>{v.revisit ? <Badge tone="green">재방문</Badge> : <Badge tone="blue">첫 내원</Badge>}</td><td className="num strong">{won(v.amount)}</td></tr>)}</tbody></table>
            ) : <Empty emoji="🏥" title="아직 내원 기록이 없어요" desc={p.upcoming ? `${dateTime(p.visitPlannedAt!)} 내원 예정이에요` : undefined} />}
          </Card>
          <Card title="받은 메시지" sub="자동 캠페인·여정 기준">
            {received.length ? received.map((c) => <div key={c.id} className="flex center gap8" style={{ padding: '8px 0' }}><span>{CHANNELS[c.channel].emoji}</span><div className="grow"><div className="t6 strong">{c.name}</div><div className="t7 subtle">{c.channel === 'auto' ? MESSENGER_LABEL[p.messenger] : CHANNELS[c.channel].label}</div></div></div>) : <span className="subtle t6">받은 메시지가 없어요</span>}
          </Card>
        </div>
        <Card title="정보">
          <dl className="kv" style={{ gridTemplateColumns: '100px 1fr' }}>
            <dt>메신저</dt><dd>{MESSENGER_LABEL[p.messenger]}</dd>
            <dt>관심 시술</dt><dd>{p.category}</dd>
            <dt>통역</dt><dd>{p.interpreter ? '필요' : '불필요'}</dd>
            <dt>수신 동의</dt><dd>{p.marketingConsent ? <Badge tone="green">마케팅 동의</Badge> : <Badge>정보성만</Badge>}</dd>
            {p.note && <><dt>메모</dt><dd>{p.note}</dd></>}
          </dl>
          <div className="mt16"><Banner>시술 상세·진료 내용은 저장하지 않고 분류만 저장해요. 국외 메신저로 보내는 정보는 국외 이전 고지에 동의한 범위에서만 써요.</Banner></div>
        </Card>
      </div>
      <Modal open={visitModal} onClose={() => setVisitModal(false)} title="내원·결제 입력" desc="결제 엑셀을 올리면 자동으로 들어가요. 급할 때는 여기서 직접 넣어도 돼요." width={460}
        footer={<><Button variant="grey" size="lg" onClick={() => setVisitModal(false)}>닫기</Button><Button size="lg" disabled={!(Number(amount) > 0)} onClick={() => {
          const visits = [...p.visits, { at: Date.now(), amount: Number(amount), category: cat, revisit: p.visits.length > 0 }];
          set({ visits, consultAt: p.consultAt ?? Date.now(), bookingAt: p.bookingAt ?? Date.now(), noShow: false }, '내원·결제를 기록했어요. 사후관리 여정이 시작돼요');
          setVisitModal(false);
        }}>기록하기</Button></>}>
        <Field label="결제액 (원, 할인 전)"><input className="input tnum" type="number" step={10000} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="시술 분류"><select className="select" value={cat} onChange={(e) => setCat(e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <div className="t7 subtle mt12">{p.visits.length ? '재방문으로 기록돼요.' : '첫 내원으로 기록되고, 채널 수수료가 계산돼요.'}</div>
      </Modal>
    </div>
  );
}
