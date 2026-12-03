import { useMemo, useState } from 'react';
import { useStore } from '../../store/store';
import { funnel, type Filter } from '../../engine/clinic';
import { GROUPABLE, GROUP_LABEL, evLabel, flagOf } from '../../data/catalog';
import { Card, PageHeader } from '../../components/ui';
import { FunnelBars, colorAt } from '../../components/charts';
import { duration, fmt, pct } from '../../lib/util';
import { FilterBar, RangeChips, useRange } from './common';

export default function FunnelPage() {
  const s = useStore();
  const { preset, setPreset, range } = useRange('90d');
  const [f, setF] = useState<Filter>({});
  const [groupBy, setGroupBy] = useState('channelName');
  const overall = useMemo(() => funnel(range, undefined, f)[0], [range.from, f, s.patientOverrides, s.extraPatients]); // eslint-disable-line
  const groups = useMemo(() => funnel(range, groupBy, f), [range.from, groupBy, f, s.patientOverrides, s.extraPatients, s.channels]); // eslint-disable-line
  const worst = overall?.steps.slice(1).reduce((a, b) => (b.fromPrev < a.fromPrev ? b : a));
  const label = (n: string) => (groupBy === 'country' ? `${flagOf(n)} ${n}` : n);
  return (
    <div>
      <PageHeader title="유치 퍼널" desc="문의 → 상담 → 예약 → 내원 → 결제까지 어디서 환자가 빠지는지 봐요. 이 기간에 들어온 문의를 끝까지 따라가요." />
      <Card pad={16} className="mb16"><div className="flex between center wrap gap12"><RangeChips value={preset} onChange={setPreset} /><FilterBar f={f} onChange={setF} /></div></Card>
      <Card title="단계별 전환" sub={`${range.label} 문의 ${fmt(overall?.steps[0].users ?? 0)}건 · 최종 결제 ${pct(overall?.steps[4].fromStart ?? 0)}`}>
        {overall && <FunnelBars steps={overall.steps} />}
        {worst && <div className="banner info mt16"><span>💡</span><div className="t5"><b>{evLabel(worst.event)}</b> 단계에서 가장 많이 빠져요. 이전 단계 대비 {pct(1 - worst.fromPrev, 0)}가 다음으로 넘어가지 못했어요 ({fmt(worst.drop)}명). {worst.event === 'booking' ? '첫 상담 응답 속도와 내용을 A/B 테스트해보세요.' : worst.event === 'visit' ? '예약 후 리마인드 메시지로 노쇼를 줄여보세요.' : '상담 응답률을 높일 방법을 실험해보세요.'}</div></div>}
      </Card>
      <Card className="mt16" title="그룹 비교" right={<select className="select sm" style={{ width: 150 }} value={groupBy} onChange={(e) => setGroupBy(e.target.value)}>{GROUPABLE.map((g) => <option key={g} value={g}>{GROUP_LABEL[g]}별</option>)}</select>}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>{GROUP_LABEL[groupBy]}</th>{['inquiry', 'consult', 'booking', 'visit', 'payment'].map((e) => <th key={e} className="num">{evLabel(e)}</th>)}<th className="num">문의 → 결제</th></tr></thead>
            <tbody>
              {groups.map((g, gi) => (
                <tr key={g.name}>
                  <td><span className="flex center gap8"><span className="dot" style={{ background: colorAt(gi) }} />{label(g.name)}</span></td>
                  {g.steps.map((st, i) => <td key={i} className="num"><div className="strong">{fmt(st.users)}</div>{i > 0 && <div className="t7 subtle">{pct(st.fromPrev, 0)} · {i === 4 ? '당일' : duration(st.medianSec)}</div>}</td>)}
                  <td className="num strong blue">{pct(g.steps[4].fromStart, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="t7 subtle mt12">각 칸 아래 숫자는 이전 단계 대비 전환율 · 걸린 시간(중앙값)이에요. 예약 → 내원은 예약일부터 실제 방한까지 걸린 시간이라 길게 나와요.</div>
      </Card>
    </div>
  );
}
