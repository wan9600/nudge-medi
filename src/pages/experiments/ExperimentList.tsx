import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { useStore } from '../../store/store';
import { computeResults, experimentDays } from '../../engine/experiments';
import type { ExpStatus } from '../../data/types';
import { Badge, Button, Card, Empty, PageHeader, Stat, Tabs } from '../../components/ui';
import { ExpStatusBadge } from '../../components/shared';
import { fmt, pct, signedPct } from '../../lib/util';

export const TYPE_LABEL = { ab: 'A/B 테스트', url: 'URL 테스트', mab: 'MAB' } as const;
export const PLACE_LABEL = { landing: '랜딩 페이지', consult: '상담 응답', message: '메시지' } as const;

export default function ExperimentList() {
  const exps = useStore((s) => s.experiments);
  const metrics = useStore((s) => s.metrics);
  const nav = useNavigate();
  const [tab, setTab] = useState<'all' | ExpStatus>('all');
  const [q, setQ] = useState('');
  const rows = useMemo(() => exps.filter((e) => (tab === 'all' || e.status === tab) && (e.name + e.key).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.num - a.num).map((e) => {
      const m = metrics.find((x) => x.id === e.primaryMetricId)!;
      const r = e.status === 'draft' ? null : computeResults(e, m);
      return { e, m, r };
    }), [exps, metrics, tab, q]);
  const completed = exps.filter((e) => e.status === 'completed');
  const wins = completed.filter((e) => e.winner && e.winner !== 'A').length;
  return (
    <div>
      <PageHeader title="랜딩·상담 A/B 테스트" desc="나라별 랜딩 페이지, 첫 상담 응답, 리마인드 메시지를 나눠서 실제로 예약·내원이 늘어나는 쪽을 통계적으로 골라요."
        actions={<Button icon={<Plus size={16} />} onClick={() => nav('/experiments/new')}>실험 만들기</Button>} />
      <div className="grid g4 mb16">
        <Card><Stat label="진행 중인 실험" value={exps.filter((e) => e.status === 'running').length} unit="개" /></Card>
        <Card><Stat label="종료된 실험" value={completed.length} unit="개" /></Card>
        <Card><Stat label="새 안이 이긴 비율" value={pct(completed.length ? wins / completed.length : 0, 0)} sub="대부분의 아이디어는 실패해요. 그래서 검증해요" /></Card>
        <Card><Stat label="오늘 참여한 방문자·환자" value={fmt(exps.filter((e) => e.status === 'running').reduce((s, e) => s + e.sim.dailyUsers * (e.traffic / 100) * (new Date().getHours() / 24), 0))} unit="명" /></Card>
      </div>
      <Card>
        <div className="flex between wrap gap12">
          <Tabs value={tab} onChange={setTab} items={[{ value: 'all', label: '전체', count: exps.length }, { value: 'running', label: '진행 중' }, { value: 'draft', label: '준비 중' }, { value: 'paused', label: '일시정지' }, { value: 'completed', label: '종료' }]} />
          <div className="input-wrap" style={{ width: 260, marginBottom: 24 }}><Search size={16} /><input className="input sm" placeholder="실험 이름 또는 키" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th style={{ width: 56 }}>번호</th><th>실험</th><th>상태</th><th>주요 지표</th><th className="num">노출 사용자</th><th>현재 결과</th><th className="num">기간</th></tr></thead>
            <tbody>
              {rows.map(({ e, m, r }) => {
                const best = r?.variants.reduce((a, b) => (b.probBest > a.probBest ? b : a));
                return (
                  <tr key={e.id} className="click" onClick={() => nav(`/experiments/${e.id}`)}>
                    <td className="subtle tnum">#{e.num}</td>
                    <td><div className="strong">{e.name}</div><div className="flex gap6 mt4 center"><Badge tone={e.type === 'mab' ? 'purple' : e.type === 'url' ? 'teal' : 'blue'}>{TYPE_LABEL[e.type]}</Badge><Badge>{PLACE_LABEL[e.place]}</Badge><span className="mono t7 subtle">{e.key}</span></div></td>
                    <td><ExpStatusBadge s={e.status} /></td>
                    <td className="t6">{m.name}</td>
                    <td className="num">{r ? fmt(r.variants.reduce((s, v) => s + v.users, 0)) : '-'}</td>
                    <td>{!r ? <span className="subtle t6">시작 전</span> : e.winner ? <Badge tone="green">🏆 {e.winner}안 적용</Badge> : r.winner ? <Badge tone="green">{r.winner}안 우세 · {pct(best!.probBest, 0)}</Badge>
                      : <span className="t6 muted">{best!.key}안 {best!.isControl ? '' : signedPct(best!.lift)} · 아직 판단 일러요</span>}</td>
                    <td className="num muted">{e.startAt ? `${experimentDays(e)}일` : '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!rows.length && <Empty emoji="🧪" title="실험이 없어요" desc="첫 실험을 만들어 가설을 검증해보세요" action={<Button onClick={() => nav('/experiments/new')}>실험 만들기</Button>} />}
      </Card>
    </div>
  );
}
