import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Megaphone } from 'lucide-react';
import { useStore } from '../../store/store';
import { channelStats, patients, rangeOf, REVISIT_WINDOWS, revisitCohorts, revisitCurves, revisitTargets } from '../../engine/clinic';
import { flagOf, MESSENGER_LABEL } from '../../data/catalog';
import { Badge, Button, Card, PageHeader, Stat } from '../../components/ui';
import { TrendChart } from '../../components/charts';
import { dateFull, fmt, pct, won } from '../../lib/util';

function heat(v: number) {
  const steps = ['#F2F8FF', '#DCEBFF', '#C9E2FF', '#90C2FF', '#64A8FF', '#4593FC', '#3182F6', '#1B64DA'];
  const i = Math.min(steps.length - 1, Math.floor(Math.pow(Math.min(1, v * 2.2), 0.7) * steps.length));
  return { background: steps[i], color: i >= 4 ? '#fff' : 'var(--grey800)' };
}

export default function Revisit() {
  const s = useStore();
  const nav = useNavigate();
  const deps = [s.patientOverrides, s.extraPatients, s.channels];
  const cohorts = useMemo(() => revisitCohorts(), deps); // eslint-disable-line
  const curves = useMemo(() => revisitCurves('country'), deps); // eslint-disable-line
  const targets = useMemo(() => revisitTargets(), deps); // eslint-disable-line
  const r = rangeOf('12m');
  const money = useMemo(() => {
    let rev = 0, all = 0, saved = 0;
    const chs = new Map(s.channels.map((c) => [c.id, c]));
    for (const p of patients()) for (const v of p.visits) {
      if (v.at < r.from) continue;
      all += v.amount;
      if (v.revisit) {
        rev += v.amount;
        const c = chs.get(p.channelId);
        if (c && !c.feeOnRevisit && c.feeType === 'percent') saved += v.amount * (1 - c.discountRate / 100) * c.feeRate / 100;
      }
    }
    return { rev, all, saved };
  }, deps); // eslint-disable-line
  const total = useMemo(() => channelStats(r).total, deps); // eslint-disable-line
  const overall90 = curves.curves.reduce((a, c) => ({ n: a.n + c.size, h: a.h + (c.values[6] ?? 0) * c.size }), { n: 0, h: 0 });
  return (
    <div>
      <PageHeader title="재방문 분석" desc="외국인 환자는 다음 방한 때 다시 와야 남아요. 재방문은 대부분 수수료가 없어서, 같은 매출이라도 이익이 훨씬 커요."
        actions={<Button icon={<Megaphone size={16} />} onClick={() => nav('/crm/campaigns/new?cohort=sg-revisit-90')}>재방문 대상에게 메시지 보내기</Button>} />
      <div className="grid g4">
        <Card><Stat label="90일 안에 다시 온 비율" value={pct(overall90.n ? overall90.h / overall90.n : 0, 1)} sub="첫 내원 후 180일 이상 지난 환자 기준" /></Card>
        <Card><Stat label="재방문 매출 비중" value={pct(money.all ? money.rev / money.all : 0, 1)} sub={`최근 12개월 ${won(money.rev)}`} /></Card>
        <Card><Stat label="재방문으로 아낀 수수료" value={won(money.saved)} sub="같은 매출을 에이전시로 받았다면" /></Card>
        <Card><Stat label="지금 연락할 환자" value={fmt(targets.length)} unit="명" sub="마지막 내원 90~180일 · 수신 동의" /></Card>
      </div>
      <Card className="mt16" title="나라별 재방문 곡선" sub="첫 내원 후 며칠 안에 다시 왔는지 (누적) · 180일을 모두 지켜본 환자 기준">
        <TrendChart labels={curves.days.map((d) => `${d}일`)} series={curves.curves.slice(0, 6).map((c) => ({ name: `${flagOf(c.name)} ${c.name}`, values: c.values.map((v) => +(v * 100).toFixed(1)) }))} format={(v) => `${v.toFixed(1)}%`} yFormat={(v) => `${v}%`} height={280} />
      </Card>
      <div className="grid g2 mt16">
        <Card title="첫 내원 월별 재방문율" sub="진할수록 많이 돌아왔어요. 빈칸은 아직 기간이 지나지 않았어요.">
          <div className="table-wrap">
            <table className="table heat compact"><thead><tr><th>첫 내원 월</th><th className="num">환자</th>{REVISIT_WINDOWS.map((w) => <th key={w} style={{ textAlign: 'center' }}>{w}일</th>)}</tr></thead>
              <tbody>{[...cohorts].reverse().map((c) => <tr key={c.month}><td>{dateFull(c.month).slice(0, 7)}</td><td className="num">{fmt(c.size)}</td>{c.values.map((v, i) => <td key={i} className="cell" style={v === null ? { background: 'var(--grey50)' } : heat(v)}>{v === null ? '' : pct(v, 0)}</td>)}</tr>)}</tbody></table>
          </div>
        </Card>
        <Card title="지금 연락할 환자" sub={`${fmt(targets.length)}명 중 누적 결제가 큰 순서`} right={<Badge tone="green">수수료 없는 매출 후보</Badge>}>
          <div className="list-inset">
            {[...targets].sort((a, b) => b.totalPaid - a.totalPaid).slice(0, 8).map((p) => (
              <div key={p.id} className="lrow click" onClick={() => nav(`/patients/${p.id}`)}>
                <span style={{ fontSize: 20 }}>{flagOf(p.country)}</span>
                <div className="grow"><div className="lrow-title">{p.name}</div><div className="lrow-desc">{p.daysSinceLastVisit}일 전 · {p.category} · {MESSENGER_LABEL[p.messenger]}</div></div>
                <div className="lrow-right t6 tnum strong">{won(p.totalPaid)}</div>
              </div>
            ))}
          </div>
          <div className="t7 subtle mt12">참고: 최근 12개월 전체 기여이익은 {won(total.contribution)}이에요.</div>
        </Card>
      </div>
    </div>
  );
}
