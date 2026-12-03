import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Pause, Play, Square, Trophy } from 'lucide-react';
import { useStore } from '../../store/store';
import { breakdown, computeResults, experimentDays } from '../../engine/experiments';
import type { Experiment, Metric } from '../../data/types';
import { Badge, Banner, Button, Card, Chips, Code, Empty, Field, Modal, PageHeader, Radio, Segmented, Slider, Stepper, Tabs, confirmDialog, toast } from '../../components/ui';
import { CIBar, TrendChart, variantColor } from '../../components/charts';
import { CondChips, ConditionEditor, ExpStatusBadge } from '../../components/shared';
import { PLACE_LABEL, TYPE_LABEL } from './ExperimentList';
import { dateFull, dateLabel, dateTime, fmt, pct, signedPct, timeAgo } from '../../lib/util';

const METRIC_TYPE = { conversion: '전환율', count: '평균 발생 횟수', value: '평균 값', retention: '리텐션', funnel: '퍼널' };
const fmtVal = (m: Metric, v: number) => (m.type === 'value' ? `${fmt(v)}원` : m.type === 'count' ? v.toFixed(3) : pct(v, 2));

function liftCell(lift: number, sig: boolean, isControl: boolean) {
  if (isControl) return <span className="subtle">기준</span>;
  return <span className="strong" style={{ color: sig ? (lift > 0 ? 'var(--green500)' : 'var(--red500)') : 'var(--grey600)' }}>{signedPct(lift)}</span>;
}

function Results({ e }: { e: Experiment }) {
  const metrics = useStore((s) => s.metrics).filter((m) => e.metricIds.includes(m.id));
  const [mid, setMid] = useState(e.primaryMetricId);
  const [chart, setChart] = useState<'rate' | 'pValue' | 'probBest' | 'alloc'>('rate');
  const all = useMemo(() => metrics.map((m) => computeResults(e, m)), [e, metrics]);
  const res = all.find((r) => r.metric.id === mid) ?? all[0];
  if (!res) return null;
  const m = res.metric;
  const chartSeries = e.variants.map((v) => ({ name: `${v.key} ${v.name}`, values: res.daily.map((d) => { const x = d.byVariant[v.key]; return chart === 'rate' ? (res.isMean ? x.rate : x.rate * 100) : chart === 'alloc' ? x.alloc * 100 : chart === 'pValue' ? x.pValue : x.probBest * 100; }) }));
  const filtered = chart === 'pValue' ? chartSeries.slice(1) : chartSeries;
  return (
    <div className="col gap16">
      <Card title="데이터 요약" sub={`그룹 A 대비 개선율 · 매시간 업데이트 · 마지막 업데이트 ${dateTime(res.updatedAt)}`}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>지표</th><th>유형</th>{e.variants.slice(1).map((v) => <th key={v.key} className="num"><span className="flex center gap6" style={{ justifyContent: 'flex-end' }}><span className="dot" style={{ background: variantColor(v.key) }} />그룹 {v.key}</span></th>)}</tr></thead>
            <tbody>
              {all.map((r) => (
                <tr key={r.metric.id} className={`click ${r.metric.id === mid ? 'highlight' : ''}`} onClick={() => setMid(r.metric.id)}>
                  <td><span className="strong">{r.metric.name}</span> {r.metric.id === e.primaryMetricId && <Badge tone="blue">주요</Badge>}</td>
                  <td className="muted t6">{METRIC_TYPE[r.metric.type]}</td>
                  {r.variants.slice(1).map((v) => <td key={v.key} className="num">{liftCell(v.lift, v.significant, false)} {v.significant && <span className="t7">✓</span>}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="t7 subtle mt12">초록색은 통계적으로 유의미하게 좋아진 지표(p &lt; 0.05), 빨간색은 나빠진 지표예요. 행을 누르면 자세히 볼 수 있어요.</div>
      </Card>
      <Card title={<span className="flex center gap8">{m.name} <Badge>{METRIC_TYPE[m.type]}</Badge></span>} sub={m.desc}
        right={<Chips sm value={mid} onChange={setMid} options={metrics.map((x) => ({ value: x.id, label: x.name }))} />}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>그룹</th><th className="num">{res.isMean ? '노출 사용자' : '전환 / 노출 사용자'}</th><th className="num">{res.isMean ? '평균' : '전환율'}</th><th className="num">A 대비 개선율</th><th>95% 신뢰구간</th><th className="num">P-value</th><th className="num">가장 우수할 확률</th></tr></thead>
            <tbody>
              {res.variants.map((v) => (
                <tr key={v.key}>
                  <td><span className="flex center gap8"><span className="ibox sm" style={{ width: 26, height: 26, background: variantColor(v.key), color: '#fff', fontWeight: 800, fontSize: 13 }}>{v.key}</span><span className="t6">{e.variants.find((x) => x.key === v.key)?.name}</span>{res.winner === v.key && <Badge tone="green">승자</Badge>}</span></td>
                  <td className="num">{res.isMean ? fmt(v.users) : `${fmt(v.conversions)} / ${fmt(v.users)}`}</td>
                  <td className="num strong">{fmtVal(m, res.isMean ? v.mean : v.rate)}</td>
                  <td className="num">{liftCell(v.lift, v.significant, v.isControl)}{!v.isControl && <div className="t7 subtle">{signedPct(v.ci[0])} ~ {signedPct(v.ci[1])}</div>}</td>
                  <td>{v.isControl ? <span className="subtle t6">기준</span> : <CIBar ci={v.ci} significant={v.significant} />}</td>
                  <td className="num">{v.isControl ? '-' : <span style={{ color: v.pValue < 0.05 ? 'var(--green500)' : undefined }}>{v.pValue < 0.001 ? '< 0.001' : v.pValue.toFixed(3)}</span>}</td>
                  <td className="num"><span className="strong">{pct(v.probBest, 0)}</span><div style={{ height: 4, background: 'var(--grey100)', borderRadius: 2, marginTop: 4 }}><div style={{ width: `${v.probBest * 100}%`, height: '100%', background: variantColor(v.key), borderRadius: 2 }} /></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="divider" />
        <div className="flex between center wrap gap8 mb12">
          <span className="t5 strong">기간별 추이 <span className="subtle t6">(누적)</span></span>
          <Segmented sm value={chart} onChange={setChart} options={[{ value: 'rate', label: res.isMean ? '평균' : '전환율' }, { value: 'pValue', label: 'P-Value' }, { value: 'probBest', label: '가장 우수할 확률' }, ...(e.type === 'mab' ? [{ value: 'alloc' as const, label: '트래픽 배분' }] : [])]} />
        </div>
        <TrendChart labels={res.daily.map((d) => dateLabel(d.date))} series={filtered} kind={chart === 'alloc' ? 'area' : 'line'} stacked={chart === 'alloc'}
          colors={(chart === 'pValue' ? e.variants.slice(1) : e.variants).map((v) => variantColor(v.key))}
          format={(v) => (chart === 'pValue' ? v.toFixed(3) : chart === 'rate' && res.isMean ? fmt(v, 2) : `${v.toFixed(1)}%`)} yFormat={(v) => (chart === 'pValue' ? v.toFixed(2) : chart === 'rate' && res.isMean ? fmt(v) : `${v}%`)} height={260} />
        {chart === 'pValue' && <div className="t7 subtle mt8">P-value가 0.05 아래로 내려가 안정되면 그 차이는 우연이 아니라고 볼 수 있어요.</div>}
        {chart === 'alloc' && <div className="t7 subtle mt8">MAB 알고리즘(톰슨 샘플링)이 매일 성과를 보고 가장 우수한 그룹에 트래픽을 더 보내요. 최소 5%는 탐색용으로 남겨둬요.</div>}
      </Card>
    </div>
  );
}

function Breakdown({ e }: { e: Experiment }) {
  const metrics = useStore((s) => s.metrics);
  const [attr, setAttr] = useState('country');
  const m = metrics.find((x) => x.id === e.primaryMetricId)!;
  const res = useMemo(() => computeResults(e, m), [e, m]);
  const rows = useMemo(() => breakdown(e, res, attr), [e, res, attr]);
  return (
    <Card title="세부 분석" sub={`${m.name} · 나라·기기·유입 경로별로 그룹 결과를 나눠봐요`}
      right={<Chips sm value={attr} onChange={setAttr} options={[{ value: 'country', label: '국가' }, { value: 'device', label: '기기' }, { value: 'source', label: '유입 경로' }, { value: 'newReturning', label: '첫 방문·재방문' }]} />}>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>세그먼트</th>{e.variants.map((v) => <th key={v.key} className="num">그룹 {v.key}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.seg}>
                <td className="strong">{r.seg}</td>
                {r.rows.map((x, i) => (
                  <td key={x.key} className="num">
                    <div className="strong">{fmtVal(m, x.rate)}</div>
                    <div className="t7">{i === 0 ? <span className="subtle">{fmt(x.users)}명 · 기준</span> : <span style={{ color: x.lift > 0.03 ? 'var(--green500)' : x.lift < -0.03 ? 'var(--red500)' : 'var(--grey500)' }}>{fmt(x.users)}명 · {signedPct(x.lift)}</span>}</div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function SettingsTab({ e }: { e: Experiment }) {
  const patch = useStore((s) => s.patch);
  const [traffic, setTraffic] = useState(e.traffic);
  const [targeting, setTargeting] = useState(e.targeting);
  const dirty = traffic !== e.traffic || JSON.stringify(targeting) !== JSON.stringify(e.targeting);
  const locked = e.status === 'completed';
  return (
    <div className="col gap16">
      <Card title="트래픽 · 타겟팅" sub={locked ? '종료된 실험은 바꿀 수 없어요' : '진행 중에도 바꿀 수 있어요. 바꾸면 바로 반영돼요.'}>
        <Field label={<>실험 트래픽 <span className="blue">{traffic}%</span></>}><Slider value={traffic} onChange={(v) => !locked && setTraffic(v)} step={5} /></Field>
        <Field label="타겟 조건">{locked ? <CondChips conds={e.targeting} /> : <ConditionEditor conds={targeting} onChange={setTargeting} />}</Field>
        {!locked && <div className="flex gap8 mt20" style={{ justifyContent: 'flex-end' }}><Button variant="grey" disabled={!dirty} onClick={() => { setTraffic(e.traffic); setTargeting(e.targeting); }}>되돌리기</Button>
          <Button disabled={!dirty} onClick={() => { patch('experiments', e.id, { traffic, targeting }, `트래픽 ${e.traffic}% → ${traffic}%, 타겟 조건 ${targeting.length}개로 바꿨어요`); toast('저장했어요. 지금 바로 반영돼요'); }}>저장하기</Button></div>}
      </Card>
      <Card title="그룹 구성">
        {e.variants.map((v) => (
          <div key={v.key} className="flex center gap12" style={{ padding: '10px 0' }}>
            <span className="ibox sm" style={{ background: variantColor(v.key), color: '#fff', fontWeight: 800 }}>{v.key}</span>
            <div className="grow"><div className="t5 strong">{v.name}</div>{v.url && <div className="mono t7 subtle">{v.url}</div>}</div>
            <span className="t5 tnum">{v.weight}%</span>
          </div>
        ))}
        <div style={{ display: 'flex', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2 }} className="mt8">{e.variants.map((v) => <div key={v.key} style={{ width: `${v.weight}%`, background: variantColor(v.key) }} />)}</div>
      </Card>
      <Card title="기타">
        <dl className="kv">
          <dt>실험 키</dt><dd className="mono">{e.key}</dd>
          <dt>실험 위치</dt><dd>{PLACE_LABEL[e.place]}</dd>
          <dt>담당자</dt><dd>{e.owner}</dd>
          <dt>만든 날</dt><dd>{dateFull(e.createdAt)}</dd>
        </dl>
      </Card>
    </div>
  );
}

export default function ExperimentDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const e = useStore((s) => s.experiments.find((x) => x.id === id));
  const metrics = useStore((s) => s.metrics);
  const patch = useStore((s) => s.patch);
  const remove = useStore((s) => s.remove);
  const [tab, setTab] = useState('results');
  const [ending, setEnding] = useState(false);
  const primary = e ? metrics.find((m) => m.id === e.primaryMetricId) : undefined;
  const res = useMemo(() => (e && primary && e.status !== 'draft' ? computeResults(e, primary) : null), [e, primary]);
  const [winner, setWinner] = useState<string>('');
  if (!e || !primary) return <Empty emoji="🤔" title="실험을 찾을 수 없어요" action={<Button onClick={() => nav('/experiments')}>목록으로</Button>} />;
  const best = res?.variants.reduce((a, b) => (b.probBest > a.probBest ? b : a));
  const stepIdx = e.status === 'draft' ? 0 : e.status === 'completed' ? 2 : 1;
  const openEnd = () => { setWinner(res?.winner ?? best?.key ?? 'A'); setEnding(true); };
  return (
    <div>
      <PageHeader back={{ to: '/experiments', label: 'A/B 테스트' }} title={<><span className="subtle">#{e.num}</span> {e.name}</>}
        badge={<span className="flex gap6"><ExpStatusBadge s={e.status} /><Badge tone={e.type === 'mab' ? 'purple' : e.type === 'url' ? 'teal' : 'blue'}>{TYPE_LABEL[e.type]}</Badge></span>}
        desc={e.hypothesis}
        actions={<>
          {e.status === 'draft' && <><Button variant="dangerWeak" onClick={async () => { if (await confirmDialog({ title: '실험을 삭제할까요?', danger: true, confirmText: '삭제하기' })) { remove('experiments', e.id); nav('/experiments'); } }}>삭제</Button>
            <Button icon={<Play size={16} />} onClick={() => { patch('experiments', e.id, { status: 'running', startAt: Date.now() }, '실험을 시작했어요'); toast('실험을 시작했어요'); }}>시작하기</Button></>}
          {e.status === 'running' && <><Button variant="white" icon={<Pause size={16} />} onClick={() => { patch('experiments', e.id, { status: 'paused' }, '실험을 일시정지했어요'); toast('일시정지했어요. 모든 사용자가 A그룹을 봐요'); }}>일시정지</Button>
            <Button icon={<Square size={14} />} onClick={openEnd}>종료하고 결정하기</Button></>}
          {e.status === 'paused' && <><Button variant="white" icon={<Play size={16} />} onClick={() => { patch('experiments', e.id, { status: 'running' }, '실험을 다시 시작했어요'); toast('실험을 다시 시작했어요'); }}>다시 시작</Button><Button onClick={openEnd}>종료하고 결정하기</Button></>}
        </>} />
      <Card className="mb16">
        <Stepper current={stepIdx} steps={[
          { label: '준비', sub: dateFull(e.createdAt) },
          { label: e.status === 'paused' ? '일시정지' : '진행', sub: e.startAt ? `${dateFull(e.startAt)} 시작 · ${experimentDays(e)}일째` : '시작 전' },
          { label: '결정', sub: e.endAt ? `${dateFull(e.endAt)} · ${e.winner}안 적용` : '승자를 정하면 전체에 적용돼요' },
        ]} />
      </Card>
      {e.status === 'completed' && e.winner && <div className="mb16"><Banner icon={<Trophy size={20} />}><b>{e.winner}안 ({e.variants.find((v) => v.key === e.winner)?.name})</b>을 전체 사용자에게 적용하고 실험을 마쳤어요. 이제 SDK는 모든 사용자에게 {e.winner}그룹을 돌려줘요.</Banner></div>}
      {e.status === 'running' && res?.winner && res.winner !== 'A' && (
        <div className="mb16"><Banner action={<Button size="sm" onClick={openEnd}>전체에 적용하기</Button>} icon={<Trophy size={20} />}>
          <b>{res.winner}안</b>이 {primary.name}을(를) <b>{signedPct(best!.lift)}</b> 높였어요. 가장 우수할 확률은 {pct(best!.probBest, 0)}예요.
        </Banner></div>
      )}
      {e.status === 'draft' ? (
        <Card><Empty emoji="🚀" title="실험을 시작하면 결과가 쌓여요" desc="시작 후 1시간마다 빈도주의(p-value)와 베이지안(가장 우수할 확률) 결과를 업데이트해요." /></Card>
      ) : (<>
        <Tabs value={tab} onChange={setTab} items={[{ value: 'results', label: '결과' }, { value: 'breakdown', label: '세부 분석' }, { value: 'settings', label: '설정' }, { value: 'code', label: 'SDK 코드' }, { value: 'history', label: '변경 기록' }]} />
        {tab === 'results' && <Results e={e} />}
        {tab === 'breakdown' && <Breakdown e={e} />}
        {tab === 'settings' && <SettingsTab e={e} />}
        {tab === 'code' && (
          <Card title={e.place === 'landing' ? '랜딩 페이지에 넣을 코드' : '적용 방법'} sub="같은 방문자·환자는 항상 같은 그룹을 받아요 (해시 기반 분배)">
            <Code>{e.place === 'landing'
              ? (e.type === 'url'
                ? `<!-- 원래 랜딩 페이지 <head>에 한 줄만 넣으면 돼요 -->\n<script src="https://cdn.nudge.example/landing.js" data-key="YOUR_SITE_KEY"></script>\n\n// 넛지가 방문자를 나누고 아래 URL로 보내요\n${e.variants.map((v) => `// ${v.key}: ${v.url}`).join('\n')}\n\n// 문의 폼 제출 시 자동으로 '상담 문의' 전환이 기록돼요`
                : `<script src="https://cdn.nudge.example/landing.js" data-key="YOUR_SITE_KEY"></script>\n<script>\n  const variant = nudge.variation('${e.key}'); // ${e.variants.map((v) => `'${v.key}'`).join(' | ')}\n  if (variant === 'B') document.body.classList.add('review-top');\n</script>`)
              : e.place === 'consult'
                ? `// 상담 인박스 연동 시 첫 응답 템플릿이 그룹별로 자동 선택돼요\n// 수동으로 쓸 때는 환자 화면의 '실험 그룹'을 보고 해당 템플릿을 보내면 돼요\n${e.variants.map((v) => `// ${v.key}: ${v.name}`).join('\n')}`
                : `// 메시지 실험은 캠페인·여정에서 바로 설정돼요\n// 캠페인 > 메시지 단계에서 'A/B 테스트' 또는 'MAB'를 고르세요\n${e.variants.map((v) => `// ${v.key}: ${v.name}`).join('\n')}`}</Code>
          </Card>
        )}
        {tab === 'history' && <Card>{e.history.map((h, i) => <div key={i} className="lrow"><div className="avatar sm">{h.who[0]}</div><div className="grow"><div className="t5">{h.action}</div><div className="t7 subtle">{h.who} · {timeAgo(h.at)}</div></div></div>)}</Card>}
      </>)}
      <Modal open={ending} onClose={() => setEnding(false)} title="어떤 안을 전체 사용자에게 적용할까요?" desc="실험을 종료하면 선택한 그룹이 모든 사용자에게 보여요. 결과 데이터는 그대로 남아요." width={480}
        footer={<><Button variant="grey" size="lg" onClick={() => setEnding(false)}>닫기</Button><Button size="lg" onClick={() => { patch('experiments', e.id, { status: 'completed', endAt: Date.now(), winner }, `${winner}안을 전체 사용자에게 적용하고 실험을 종료했어요`); setEnding(false); toast(`${winner}안을 전체 사용자에게 적용했어요`); }}>{winner}안 적용하기</Button></>}>
        <div className="col gap8">
          {res?.variants.map((v) => (
            <div key={v.key} className={`choice ${winner === v.key ? 'selected' : ''}`} style={{ padding: 14 }} onClick={() => setWinner(v.key)}>
              <Radio checked={winner === v.key} onChange={() => setWinner(v.key)}><span className="t5 strong">{v.key} · {e.variants.find((x) => x.key === v.key)?.name}</span></Radio>
              <span className="grow" /><span className="t6 muted">우수할 확률 {pct(v.probBest, 0)}</span>{res.winner === v.key && <Badge tone="green">추천</Badge>}
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
