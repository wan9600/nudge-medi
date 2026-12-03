import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Copy, Pause, Pencil, Play, Square } from 'lucide-react';
import { useStore } from '../../store/store';
import { campaignStats, channelLabels } from '../../engine/campaigns';
import { CHANNELS, evLabel } from '../../data/catalog';
import { Badge, Banner, Button, Card, Chips, Empty, PageHeader, Stat, confirmDialog, toast } from '../../components/ui';
import { TrendChart, variantColor } from '../../components/charts';
import { CampaignStatusBadge, CondChips } from '../../components/shared';
import { PhonePreview } from '../../components/PhonePreview';
import { dateLabel, fmt, pct, signedPct, uid, won } from '../../lib/util';
import { deliveryText } from './Campaigns';

export default function CampaignDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const s = useStore();
  const c = s.campaigns.find((x) => x.id === id);
  const st = useMemo(() => (c ? campaignStats(c) : null), [c]);
  const [vk, setVk] = useState('A');
  if (!c || !st) return <Empty emoji="🤔" title="캠페인을 찾을 수 없어요" action={<Button onClick={() => nav('/crm/campaigns')}>목록으로</Button>} />;
  const L = channelLabels(c.channel);
  const ch = CHANNELS[c.channel];
  const cohort = s.segments.find((x) => x.id === c.audience.cohortId);
  const setStatus = (status: typeof c.status, msg: string) => { s.patch('campaigns', c.id, { status }); toast(msg); };
  const bestV = st.variants.reduce((a, b) => (b.probBest > a.probBest ? b : a));
  const steps = [
    { label: '발송', v: st.sent }, { label: L.reachLabel, v: st.delivered }, { label: L.clickLabel, v: st.clicked }, { label: `전환 (${evLabel(c.goal.event)})`, v: st.converted },
  ];
  const variant = c.variants.find((x) => x.key === vk) ?? c.variants[0];
  return (
    <div>
      <PageHeader back={{ to: '/crm/campaigns', label: '캠페인' }} title={c.name} badge={<span className="flex gap6"><CampaignStatusBadge s={c.status} /><Badge lg tone={ch.color as 'blue'}>{ch.emoji} {ch.label}</Badge></span>}
        desc={`${deliveryText(c)} · 담당 ${c.owner}`}
        actions={<>
          <Button variant="white" icon={<Copy size={15} />} onClick={() => { const nid = uid('cp'); s.upsert('campaigns', { ...structuredClone(c), id: nid, name: `${c.name} (복사본)`, status: 'draft', createdAt: Date.now(), updatedAt: Date.now() }); toast('캠페인을 복제했어요'); nav(`/crm/campaigns/${nid}`); }}>복제</Button>
          {c.status !== 'completed' && <Button variant="white" icon={<Pencil size={15} />} onClick={() => nav(`/crm/campaigns/${c.id}/edit`)}>수정</Button>}
          {c.status === 'running' && <Button variant="white" icon={<Pause size={15} />} onClick={() => setStatus('paused', '일시정지했어요. 대기 중인 메시지도 보내지 않아요')}>일시정지</Button>}
          {(c.status === 'paused' || c.status === 'draft') && <Button icon={<Play size={15} />} onClick={() => setStatus('running', '캠페인을 시작했어요')}>{c.status === 'draft' ? '시작하기' : '다시 시작'}</Button>}
          {(c.status === 'running' || c.status === 'paused' || c.status === 'scheduled') && <Button variant="dangerWeak" icon={<Square size={13} />} onClick={async () => { if (await confirmDialog({ title: '캠페인을 종료할까요?', desc: '종료하면 다시 시작할 수 없어요. 성과 리포트는 그대로 남아요.', danger: true, confirmText: '종료하기' })) setStatus('completed', '캠페인을 종료했어요'); }}>종료</Button>}
        </>} />
      {c.status === 'scheduled' && <div className="mb16"><Banner tone="info">{c.delivery.sendAt?.replace('T', ' ')}에 약 {fmt(c.sim.audience)}명에게 보낼 예정이에요. 그 전까지는 언제든 수정할 수 있어요.</Banner></div>}
      {c.status === 'draft' && <div className="mb16"><Banner tone="yellow">아직 작성 중인 캠페인이에요. 시작하면 성과가 집계돼요.</Banner></div>}
      <div className="grid g4">
        <Card><Stat label="발송" value={fmt(st.sent)} unit="건" sub={st.failed ? `실패 ${fmt(st.failed)}건` : undefined} /></Card>
        <Card><Stat label={`${L.clickLabel}률`} value={pct(st.ctr)} sub={`${fmt(st.clicked)}명`} /></Card>
        <Card><Stat label="전환율" value={pct(st.cvr)} sub={`${L.clickLabel} 후 ${evLabel(c.goal.event)}`} /></Card>
        <Card><Stat label="전환 매출" value={won(st.revenue)} sub={`수신 거부 ${fmt(st.optOut)}명`} /></Card>
      </div>
      <div className="grid g-main-side mt16">
        <div className="col gap16">
          <Card title="전환 퍼널" sub="메시지를 받은 뒤 실제 목표 행동까지 이어진 비율이에요">
            <div className="col gap12">
              {steps.map((x, i) => (
                <div key={x.label}>
                  <div className="flex between t6 mb8"><span className="strong">{x.label}</span><span className="tnum">{fmt(x.v)} <span className="subtle">{i > 0 ? `· 이전 대비 ${pct(steps[i - 1].v ? x.v / steps[i - 1].v : 0)}` : ''}</span></span></div>
                  <div style={{ height: 28, background: 'var(--grey50)', borderRadius: 8 }}><div style={{ height: '100%', width: `${st.sent ? Math.max(0.6, (x.v / st.sent) * 100) : 0}%`, background: '#3182F6', opacity: 1 - i * 0.18, borderRadius: 8, transition: 'width .6s' }} /></div>
                </div>
              ))}
            </div>
          </Card>
          {st.daily.length > 1 && (
            <Card title={`일별 ${L.clickLabel} · 전환`} sub="자동으로 만들어지는 리포트예요">
              <TrendChart labels={st.daily.map((d) => dateLabel(d.date))} series={[{ name: L.clickLabel, values: st.daily.map((d) => d.clicked) }, { name: '전환', values: st.daily.map((d) => d.converted) }]} height={220} />
            </Card>
          )}
          {c.abMode !== 'none' && (
            <Card title={c.abMode === 'mab' ? 'MAB 소재 성과' : 'A/B 테스트 결과'} sub={`${L.clickLabel}률 기준 · A안 대비`}>
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>메시지</th><th className="num">발송</th><th className="num">{L.clickLabel}률</th><th className="num">A 대비</th><th className="num">전환율</th><th className="num">가장 우수할 확률</th>{c.abMode === 'mab' && <th className="num">현재 배분</th>}</tr></thead>
                  <tbody>
                    {st.variants.map((x, i) => (
                      <tr key={x.key} className={x.key === vk ? 'highlight' : ''} style={{ cursor: 'pointer' }} onClick={() => setVk(x.key)}>
                        <td><span className="flex center gap8"><span className="ibox sm" style={{ width: 26, height: 26, background: variantColor(x.key), color: '#fff', fontWeight: 800, fontSize: 13 }}>{x.key}</span><span className="t6 ellipsis" style={{ maxWidth: 220 }}>{c.variants[i].title || c.variants[i].body}</span>{bestV.key === x.key && bestV.probBest > 0.9 && <Badge tone="green">우수</Badge>}</span></td>
                        <td className="num">{fmt(x.sent)}</td>
                        <td className="num strong">{pct(x.ctr, 2)}</td>
                        <td className="num">{i === 0 ? <span className="subtle">기준</span> : <span style={{ color: x.pValue < 0.05 ? (x.lift > 0 ? 'var(--green500)' : 'var(--red500)') : 'var(--grey600)' }} className="strong">{signedPct(x.lift)}</span>}</td>
                        <td className="num">{pct(x.cvr)}</td>
                        <td className="num strong">{pct(x.probBest, 0)}</td>
                        {c.abMode === 'mab' && <td className="num">{pct(x.alloc, 0)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {bestV.probBest > 0.95 && <div className="banner info mt16"><span>🏆</span><div className="t5"><b>{bestV.key}안</b>이 가장 좋아요. {c.abMode === 'mab' ? 'MAB가 이미 대부분의 트래픽을 이 소재로 보내고 있어요.' : '다음 캠페인부터 이 문구를 기본으로 써보세요.'}</div></div>}
            </Card>
          )}
        </div>
        <div className="col gap16">
          <Card title="메시지" right={c.variants.length > 1 ? <Chips sm value={vk} onChange={setVk} options={c.variants.map((x) => ({ value: x.key, label: `${x.key}안` }))} /> : undefined}>
            <PhonePreview channel={c.channel} m={variant} />
          </Card>
          <Card title="설정">
            <dl className="kv" style={{ gridTemplateColumns: '90px 1fr' }}>
              <dt>대상</dt><dd>{c.audience.type === 'all' ? '전체 사용자' : c.audience.type === 'cohort' ? `${cohort?.emoji ?? ''} ${cohort?.name ?? '삭제된 코호트'}` : <CondChips conds={c.audience.conditions ?? []} />}</dd>
              <dt>시점</dt><dd>{deliveryText(c)}</dd>
              <dt>전환 목표</dt><dd>{evLabel(c.goal.event)} · {c.goal.hours < 24 ? `${c.goal.hours}시간` : `${c.goal.hours / 24}일`}</dd>
              <dt>규칙</dt><dd>{`${c.rules.dedupeDays}일 중복 방지${c.rules.quietHours ? ` · 밤 ${c.rules.quietStart}~${c.rules.quietEnd} 제한${c.rules.localTime ? ' (현지 시간)' : ''}` : ''}`}</dd>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
