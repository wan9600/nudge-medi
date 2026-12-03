import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Link2, Repeat, Sparkles } from 'lucide-react';
import { useStore } from '../store/store';
import { channelStats, insights, monthly, previousOf, rangeOf, upcomingVisits } from '../engine/clinic';
import { flagOf, MESSENGER_LABEL } from '../data/catalog';
import { Badge, Button, Card, CountUp, Empty, Stat } from '../components/ui';
import { TrendChart } from '../components/charts';
import { dateFull, fmt, won } from '../lib/util';
import { signedWon } from './clinic/common';

export default function Home() {
  const nav = useNavigate();
  const s = useStore();
  const r = rangeOf('30d');
  const cur = useMemo(() => channelStats(r).total, [s.channels, s.patientOverrides, s.extraPatients]); // eslint-disable-line
  const prev = useMemo(() => channelStats(previousOf(r)).total, [s.channels, s.patientOverrides, s.extraPatients]); // eslint-disable-line
  const months = useMemo(() => monthly(12), [s.channels, s.patientOverrides, s.extraPatients]);
  const ins = useMemo(() => insights(), [s.channels, s.patientOverrides, s.extraPatients]);
  const ranking = useMemo(() => channelStats(rangeOf('90d')).rows.filter((x) => x.newPatients >= 3).sort((a, b) => b.perPatient - a.perPatient), [s.channels, s.patientOverrides, s.extraPatients]);
  const upcoming = useMemo(() => upcomingVisits(7), [s.patientOverrides, s.extraPatients]);
  const d = (c: number, p: number) => (p ? (c - p) / Math.abs(p) : 0);
  const maxPP = Math.max(1, ...ranking.map((x) => Math.abs(x.perPatient)));
  const toneColor: Record<string, string> = { red: 'var(--red500)', green: 'var(--green500)', blue: 'var(--blue500)', orange: 'var(--orange500)' };
  return (
    <div className="fade-in">
      <div className="page-head">
        <div>
          <div className="muted t5">{s.settings.clinicName} · 최근 30일</div>
          <h1 className="page-title mt4">어느 채널이 실제로 남기는지 확인해보세요</h1>
        </div>
        <div className="flex gap8 wrap">
          <Button variant="white" icon={<Link2 size={16} />} onClick={() => nav('/links')}>추적 링크 만들기</Button>
          <Button icon={<Repeat size={16} />} onClick={() => nav('/revisit')}>재방문 대상 보기</Button>
        </div>
      </div>

      <div className="grid g4">
        <Card><Stat label="새 환자" value={<CountUp value={cur.newPatients} />} unit="명" delta={d(cur.newPatients, prev.newPatients)} sub="이전 30일 대비" /></Card>
        <Card><Stat label="결제액" value={<CountUp value={cur.revenue} format={won} />} delta={d(cur.revenue, prev.revenue)} sub="할인 후 · 재방문 포함" /></Card>
        <Card><Stat label="유치 비용" value={<CountUp value={cur.cost} format={won} />} delta={d(cur.cost, prev.cost)} deltaGood={false} sub="수수료+고정비+통역" /></Card>
        <Card><Stat label="기여이익" value={<CountUp value={cur.contribution} format={won} />} delta={d(cur.contribution, prev.contribution)} sub={`새 환자 1명당 ${won(cur.perPatient)}`} /></Card>
      </div>

      <div className="grid g-main-side mt16">
        <div className="col gap16">
          <Card title="월별 환자 수" sub="첫 내원과 재방문 · 최근 12개월">
            <TrendChart labels={months.map((m) => m.label)} series={[{ name: '새 환자', values: months.map((m) => m.newPatients) }, { name: '재방문', values: months.map((m) => m.revisits) }]} kind="bar" stacked height={220} format={(v) => `${fmt(v)}명`} />
            <div className="t7 subtle mt8">데모 데이터는 2026년 1월 외국인 미용성형 부가세 환급 특례 종료 뒤 문의가 줄어든 흐름을 반영했어요.</div>
          </Card>
          <Card title="월별 기여이익" sub="결제액 − 수수료 − 고정비 − 통역비">
            <TrendChart labels={months.map((m) => m.label)} series={[{ name: '기여이익', values: months.map((m) => Math.round(m.contribution)) }]} kind="bar" height={200} format={signedWon} />
          </Card>
        </div>
        <Card style={{ background: 'linear-gradient(160deg,#F4F8FF 0%,#fff 55%)' }}>
          <div className="flex center gap8"><Sparkles size={18} color="var(--blue500)" /><span className="t4">이번 주 할 일</span><Badge tone="purple">자동 분석 · 최근 90일</Badge></div>
          <div className="col gap12 mt16">
            {ins.map((i) => (
              <div key={i.title} className="lrow click" style={{ padding: 12, alignItems: 'flex-start', background: '#fff', boxShadow: 'var(--shadow-1)' }} onClick={() => nav(i.to)}>
                <span className="dot" style={{ background: toneColor[i.tone], marginTop: 7 }} />
                <div className="grow"><div className="t5 strong">{i.title}</div><div className="t6 muted mt4" style={{ lineHeight: 1.6 }}>{i.body}</div></div>
                <ChevronRight size={16} color="var(--grey400)" style={{ marginTop: 4 }} />
              </div>
            ))}
          </div>
          <Button variant="weak" full className="mt16" onClick={() => useStore.getState().setAiOpen(true)}>AI에게 더 물어보기</Button>
        </Card>
      </div>

      <div className="grid g2 mt16">
        <Card title="새 환자 1명당 기여이익" sub="최근 90일 · 새 환자 3명 이상 채널" right={<Button variant="ghost" size="sm" onClick={() => nav('/channels')}>전체 보기</Button>}>
          <div className="col gap12">
            {ranking.map((x) => (
              <div key={x.ch.id} className="click" style={{ cursor: 'pointer' }} onClick={() => nav(`/channels/${x.ch.id}`)}>
                <div className="flex between t6 mb8"><span className="strong ellipsis">{x.ch.name}</span><span className="tnum strong" style={{ color: x.perPatient < 0 ? 'var(--red500)' : 'var(--grey900)' }}>{signedWon(x.perPatient)}</span></div>
                <div style={{ height: 8, background: 'var(--grey100)', borderRadius: 4 }}><div style={{ width: `${(Math.abs(x.perPatient) / maxPP) * 100}%`, height: '100%', borderRadius: 4, background: x.perPatient < 0 ? 'var(--red500)' : 'var(--blue500)' }} /></div>
              </div>
            ))}
          </div>
        </Card>
        <Card title="이번 주 내원 예정" sub={`${upcoming.length}명 · 통역이 필요한 환자를 미리 확인하세요`} right={<Button variant="ghost" size="sm" onClick={() => nav('/patients?stage=booking')}>예약 환자</Button>}>
          {upcoming.length ? (
            <div className="list-inset">
              {upcoming.slice(0, 7).map((p) => (
                <div key={p.id} className="lrow click" onClick={() => nav(`/patients/${p.id}`)}>
                  <span style={{ fontSize: 22 }}>{flagOf(p.country)}</span>
                  <div className="grow"><div className="lrow-title">{p.name}</div><div className="lrow-desc">{dateFull(p.visitPlannedAt!)} {new Date(p.visitPlannedAt!).toTimeString().slice(0, 5)} · {p.category} · {MESSENGER_LABEL[p.messenger]}</div></div>
                  <div className="lrow-right">{p.interpreter && <Badge tone="orange">통역</Badge>}<Badge>{p.channelName.split(' · ')[0]}</Badge></div>
                </div>
              ))}
            </div>
          ) : <Empty emoji="🗓️" title="이번 주 예약이 없어요" />}
        </Card>
      </div>
    </div>
  );
}
