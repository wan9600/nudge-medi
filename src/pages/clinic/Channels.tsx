import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Download, Pencil, Plus } from 'lucide-react';
import { useStore } from '../../store/store';
import { channelStats, funnel, linkStats, monthly, patients, type ChStat, type Filter } from '../../engine/clinic';
import { flagOf, KIND_META } from '../../data/catalog';
import { Badge, Banner, Button, Card, Empty, IBox, PageHeader, Stat } from '../../components/ui';
import { Donut, FunnelBars, TrendChart } from '../../components/charts';
import { fmt, pct, won } from '../../lib/util';
import { ChannelEditModal, FilterBar, RangeChips, feeText, signedWon, useRange } from './common';

function downloadCsv(name: string, rows: (string | number)[][]) {
  const csv = '﻿' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `${name}.csv`;
  a.click();
}
const roiText = (x: ChStat) => (Number.isFinite(x.roi) ? `${(x.roi * 100).toFixed(0)}%` : '비용 없음');
type SortKey = 'contribution' | 'perPatient' | 'newPatients' | 'revenue' | 'cost' | 'cohortVisitRate';

export default function Channels() {
  const nav = useNavigate();
  const s = useStore();
  const { preset, setPreset, range } = useRange('90d');
  const [f, setF] = useState<Filter>({});
  const [sort, setSort] = useState<SortKey>('contribution');
  const [editing, setEditing] = useState<string | null>(null);
  const { rows, total } = useMemo(() => channelStats(range, f), [range.from, range.to, f, s.channels, s.patientOverrides, s.extraPatients]); // eslint-disable-line
  const sorted = [...rows].sort((a, b) => b[sort] - a[sort]);
  const maxAbs = Math.max(1, ...rows.map((x) => Math.abs(x.perPatient)));
  const th = (k: SortKey, label: string) => <th className="num" style={{ cursor: 'pointer', color: sort === k ? 'var(--grey900)' : undefined }} onClick={() => setSort(k)}>{label}{sort === k ? ' ↓' : ''}</th>;
  return (
    <div>
      <PageHeader title="채널 성과" desc="에이전시·플랫폼·인플루언서·광고를 같은 기준으로 비교해요. 판단 기준은 결제액이 아니라 병원에 남는 기여이익이에요."
        actions={<><Button variant="white" icon={<Download size={15} />} onClick={() => downloadCsv('channel_performance', [['채널', '문의', '문의→내원', '새 환자', '재방문', '결제액', '수수료', '고정비', '통역비', '할인', '기여이익', '1명당 기여이익'], ...sorted.map((x) => [x.ch.name, x.inquiries, pct(x.cohortVisitRate), x.newPatients, x.revisits, Math.round(x.revenue), Math.round(x.fee), Math.round(x.fixed), x.interp, Math.round(x.discount), Math.round(x.contribution), Math.round(x.perPatient)])])}>CSV</Button>
          <Button icon={<Plus size={16} />} onClick={() => setEditing('new')}>채널 추가</Button></>} />
      <Card pad={16} className="mb16"><div className="flex between center wrap gap12"><RangeChips value={preset} onChange={setPreset} /><FilterBar f={f} onChange={setF} /></div></Card>
      <div className="grid g4">
        <Card><Stat label="새 환자" value={fmt(total.newPatients)} unit="명" sub={`재방문 ${fmt(total.revisits)}건`} /></Card>
        <Card><Stat label="결제액" value={won(total.revenue)} sub={`할인 ${won(total.discount)} 반영`} /></Card>
        <Card><Stat label="유치 비용" value={won(total.cost)} sub={`수수료 ${won(total.fee)} · 고정비 ${won(total.fixed)}`} /></Card>
        <Card><Stat label="기여이익" value={signedWon(total.contribution)} sub={`새 환자 1명당 ${signedWon(total.perPatient)}`} /></Card>
      </div>
      <div className="grid g2 mt16">
        <Card title="새 환자 1명당 기여이익" sub={`${range.label} · 채널을 누르면 자세히 봐요`}>
          <div className="col gap12">
            {[...rows].sort((a, b) => b.perPatient - a.perPatient).map((x) => (
              <div key={x.ch.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/channels/${x.ch.id}`)}>
                <div className="flex between t6 mb8"><span className="ellipsis"><span className="subtle">{KIND_META[x.ch.kind].emoji}</span> {x.ch.name}</span><span className="tnum strong" style={{ color: x.perPatient < 0 ? 'var(--red500)' : undefined }}>{x.newPatients ? signedWon(x.perPatient) : '-'}</span></div>
                <div style={{ height: 8, background: 'var(--grey100)', borderRadius: 4 }}><div style={{ width: `${(Math.abs(x.perPatient) / maxAbs) * 100}%`, height: '100%', borderRadius: 4, background: x.perPatient < 0 ? 'var(--red500)' : 'var(--blue500)' }} /></div>
              </div>
            ))}
          </div>
        </Card>
        <Card title="결제액은 어디로 가나요?" sub="결제액을 100으로 봤을 때">
          {total.revenue > 0 ? (
            <div className="col gap12">
              {[['수수료', total.fee, '#F08C00'], ['고정비 (광고·인플루언서·콘텐츠)', total.fixed, '#A234C7'], ['통역비', total.interp, '#0F9E8E'], ['병원에 남는 기여이익', total.contribution, '#3182F6']].map(([label, v, c]) => (
                <div key={label as string}>
                  <div className="flex between t6 mb8"><span>{label}</span><span className="tnum strong">{pct((v as number) / total.revenue, 1)} · {won(v as number)}</span></div>
                  <div style={{ height: 10, background: 'var(--grey100)', borderRadius: 5 }}><div style={{ width: `${Math.max(0, ((v as number) / total.revenue) * 100)}%`, height: '100%', background: c as string, borderRadius: 5 }} /></div>
                </div>
              ))}
              <div className="t7 subtle">할인으로 깎아준 금액 {won(total.discount)}은 결제액에서 이미 빠져 있어요.</div>
            </div>
          ) : <Empty emoji="🧾" title="이 조건의 결제가 없어요" />}
        </Card>
      </div>
      <Card className="mt16" title="채널별 상세" sub="열 제목을 누르면 정렬돼요. 고정비는 국가·시술 필터를 걸면 문의 비중만큼 나눠서 계산해요.">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>채널</th><th className="num">문의</th>{th('cohortVisitRate', '문의→내원')}{th('newPatients', '새 환자')}<th className="num">재방문</th>{th('revenue', '결제액')}{th('cost', '유치 비용')}{th('contribution', '기여이익')}{th('perPatient', '1명당')}<th className="num">ROI</th><th /></tr></thead>
            <tbody>
              {sorted.map((x) => (
                <tr key={x.ch.id} className="click" onClick={() => nav(`/channels/${x.ch.id}`)}>
                  <td><div className="flex center gap8"><IBox tone={KIND_META[x.ch.kind].tone} size="sm">{KIND_META[x.ch.kind].emoji}</IBox><div><div className="strong">{x.ch.name}</div><div className="t7 subtle">{feeText(x.ch)}{x.ch.monthlyCost ? ` · 월 ${won(x.ch.monthlyCost)}` : ''}{x.ch.discountRate ? ` · 할인 ${x.ch.discountRate}%` : ''}</div></div></div></td>
                  <td className="num">{fmt(x.inquiries)}</td>
                  <td className="num">{pct(x.cohortVisitRate, 0)}</td>
                  <td className="num strong">{fmt(x.newPatients)}</td>
                  <td className="num">{fmt(x.revisits)}</td>
                  <td className="num">{won(x.revenue)}</td>
                  <td className="num">{won(x.cost)}</td>
                  <td className="num strong" style={{ color: x.contribution < 0 ? 'var(--red500)' : 'var(--grey900)' }}>{signedWon(x.contribution)}</td>
                  <td className="num">{x.newPatients ? signedWon(x.perPatient) : '-'}</td>
                  <td className="num t6">{roiText(x)}</td>
                  <td onClick={(e) => { e.stopPropagation(); setEditing(x.ch.id); }}><Button variant="ghost" size="sm" iconOnly aria-label="채널 설정"><Pencil size={14} /></Button></td>
                </tr>
              ))}
              <tr className="sub"><td className="strong">합계</td><td className="num">{fmt(total.inquiries)}</td><td className="num">{pct(total.cohortVisitRate, 0)}</td><td className="num strong">{fmt(total.newPatients)}</td><td className="num">{fmt(total.revisits)}</td><td className="num">{won(total.revenue)}</td><td className="num">{won(total.cost)}</td><td className="num strong">{signedWon(total.contribution)}</td><td className="num">{signedWon(total.perPatient)}</td><td className="num">{roiText(total)}</td><td /></tr>
            </tbody>
          </table>
        </div>
        <div className="t7 subtle mt12">기여이익 = 결제액(할인 후) − 수수료 − 고정비 − 통역비. ROI = 기여이익 ÷ 유치 비용. 1명당 = 기여이익 ÷ 새 환자 수 (재방문 매출 포함).</div>
      </Card>
      {editing && <ChannelEditModal key={editing} open onClose={() => setEditing(null)} channel={editing === 'new' ? null : s.channels.find((c) => c.id === editing) ?? null} />}
    </div>
  );
}

export function ChannelDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const s = useStore();
  const ch = s.channels.find((c) => c.id === id);
  const { preset, setPreset, range } = useRange('90d');
  const [editing, setEditing] = useState(false);
  const stat = useMemo(() => channelStats(range).rows.find((x) => x.ch.id === id), [range.from, range.to, id, s.channels, s.patientOverrides, s.extraPatients]); // eslint-disable-line
  const fn = useMemo(() => funnel(range, 'channelName').find((g) => g.name === ch?.name), [range.from, range.to, ch?.name, s.patientOverrides]); // eslint-disable-line
  const months = useMemo(() => (id ? monthly(12, id) : []), [id, s.channels, s.patientOverrides]);
  const mix = useMemo(() => {
    const m = new Map<string, number>();
    patients().filter((p) => p.channelId === id && p.inquiryAt >= range.from).forEach((p) => m.set(`${flagOf(p.country)} ${p.country}`, (m.get(`${flagOf(p.country)} ${p.country}`) || 0) + 1));
    return [...m.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [id, range.from]);
  const links = useMemo(() => linkStats().filter((l) => l.link.channelId === id), [id, s.links]);
  if (!ch || !stat) return <Empty emoji="🤔" title="채널을 찾을 수 없어요" action={<Button onClick={() => nav('/channels')}>목록으로</Button>} />;
  const steps: [string, number, boolean][] = [['결제액 (할인 후)', stat.revenue, false], ['수수료', stat.fee, true], ['고정비', stat.fixed, true], ['통역비', stat.interp, true]];
  return (
    <div>
      <PageHeader back={{ to: '/channels', label: '채널 성과' }} title={ch.name} badge={<Badge tone={KIND_META[ch.kind].tone as 'blue'} lg>{KIND_META[ch.kind].emoji} {KIND_META[ch.kind].label}</Badge>}
        desc={`${feeText(ch)}${ch.monthlyCost ? ` · 월 고정비 ${won(ch.monthlyCost)}` : ''} · 평균 할인 ${ch.discountRate}%${ch.feeOnRevisit ? ' · 재방문에도 수수료' : ''}${ch.note ? ` · ${ch.note}` : ''}`}
        actions={<><RangeChips value={preset} onChange={setPreset} /><Button variant="white" icon={<Pencil size={15} />} onClick={() => setEditing(true)}>조건 수정</Button></>} />
      {stat.newPatients >= 3 && stat.perPatient < 0 && <div className="mb16"><Banner tone="warn">이 채널은 {range.label} 동안 환자를 데려올수록 손해였어요 (새 환자 1명당 {signedWon(stat.perPatient)}). 계약 조건이나 예산을 다시 보는 게 좋아요.</Banner></div>}
      <div className="grid g4">
        <Card><Stat label="새 환자" value={fmt(stat.newPatients)} unit="명" sub={`문의 ${fmt(stat.inquiries)}건 · 내원 ${pct(stat.cohortVisitRate, 0)}`} /></Card>
        <Card><Stat label="결제액" value={won(stat.revenue)} sub={`재방문 ${fmt(stat.revisits)}건 포함`} /></Card>
        <Card><Stat label="환자 1명 데려오는 데 든 돈" value={won(stat.cac)} sub="수수료+고정비+통역+할인" /></Card>
        <Card><Stat label="새 환자 1명당 기여이익" value={signedWon(stat.perPatient)} sub={`ROI ${roiText(stat)}`} /></Card>
      </div>
      <div className="grid g2 mt16">
        <Card title="기여이익 계산" sub={range.label}>
          <div className="col gap8">
            {steps.map(([label, v, minus]) => <div key={label} className="flex between t5" style={{ padding: '6px 0' }}><span className="muted">{minus ? '− ' : ''}{label}</span><span className="tnum">{won(v)}</span></div>)}
            <div className="divider" style={{ margin: '4px 0' }} />
            <div className="flex between t4"><span>= 기여이익</span><span className="tnum" style={{ color: stat.contribution < 0 ? 'var(--red500)' : 'var(--blue500)' }}>{signedWon(stat.contribution)}</span></div>
            <div className="t7 subtle mt8">참고: 할인으로 깎아준 금액 {won(stat.discount)} · 노쇼 {fmt(stat.noShows)}건</div>
          </div>
        </Card>
        <Card title="유치 퍼널" sub="이 기간에 들어온 문의 기준">{fn ? <FunnelBars steps={fn.steps} height={160} /> : <Empty emoji="🫧" title="이 기간의 문의가 없어요" />}</Card>
      </div>
      <div className="grid g2 mt16">
        <Card title="월별 새 환자"><TrendChart labels={months.map((m) => m.label)} series={[{ name: '새 환자', values: months.map((m) => m.newPatients) }, { name: '재방문', values: months.map((m) => m.revisits) }]} kind="bar" stacked height={200} /></Card>
        <Card title="월별 기여이익"><TrendChart labels={months.map((m) => m.label)} series={[{ name: '기여이익', values: months.map((m) => Math.round(m.contribution)) }]} kind="bar" height={200} format={signedWon} /></Card>
      </div>
      <div className="grid g2 mt16">
        <Card title="국가 구성" sub={`${range.label} 문의 기준`}>{mix.length ? <Donut data={mix} format={(v) => `${fmt(v)}명`} height={150} /> : <Empty emoji="🌐" title="문의가 없어요" />}</Card>
        <Card title="이 채널의 추적 링크·코드" right={<Button variant="weak" size="sm" onClick={() => nav('/links')}>링크 관리</Button>}>
          {links.length ? links.map((l) => (
            <div key={l.link.id} className="flex between center" style={{ padding: '10px 0', borderBottom: '1px solid var(--grey100)' }}>
              <div><div className="mono t6 strong">{l.link.code}</div><div className="t7 subtle">{l.link.name}</div></div>
              <div className="t6 tnum" style={{ textAlign: 'right' }}>문의 {fmt(l.inquiries)} · 환자 {fmt(l.patients)}<div className="t7 subtle">{won(l.revenue)}</div></div>
            </div>
          )) : <Empty emoji="🔗" title="연결된 링크가 없어요" />}
        </Card>
      </div>
      {editing && <ChannelEditModal key={ch.id} open onClose={() => setEditing(false)} channel={ch} />}
    </div>
  );
}
