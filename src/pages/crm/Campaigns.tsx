import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { useStore } from '../../store/store';
import { campaignStats } from '../../engine/campaigns';
import { CHANNELS, evLabel } from '../../data/catalog';
import type { Campaign, Channel } from '../../data/types';
import { Badge, Button, Card, Empty, IBox, PageHeader, Stat, Tabs } from '../../components/ui';
import { CampaignStatusBadge } from '../../components/shared';
import { compact, fmt, pct, timeAgo, won, WEEKDAYS } from '../../lib/util';

export function deliveryText(c: Campaign) {
  const d = c.delivery;
  if (d.type === 'now') return '즉시 발송';
  if (d.type === 'once') return `예약 · ${d.sendAt?.replace('T', ' ')}`;
  if (d.type === 'repeat' && d.repeat) return `${d.repeat.everyWeeks === 1 ? '매주' : `${d.repeat.everyWeeks}주마다`} ${d.repeat.days.map((x) => WEEKDAYS[x]).join('·')} ${d.repeat.time}`;
  if (d.type === 'event' && d.trigger) return `${evLabel(d.trigger.event)} ${d.trigger.delayMin ? `${d.trigger.delayMin >= 1440 ? `${d.trigger.delayMin / 1440}일` : d.trigger.delayMin >= 60 ? `${d.trigger.delayMin / 60}시간` : `${d.trigger.delayMin}분`} 뒤` : '직후'}`;
  return 'API 호출 시';
}

export default function Campaigns() {
  const campaigns = useStore((s) => s.campaigns);
  const nav = useNavigate();
  const [ch, setCh] = useState<'all' | Channel>('all');
  const [q, setQ] = useState('');
  const rows = useMemo(() => campaigns.filter((c) => (ch === 'all' || c.channel === ch || (ch === 'email' && c.channel === 'sms')) && c.name.includes(q)).map((c) => ({ c, st: campaignStats(c) })), [campaigns, ch, q]);
  const totals = useMemo(() => campaigns.map(campaignStats).reduce((a, s) => ({ sent: a.sent + s.sent, clicked: a.clicked + s.clicked, converted: a.converted + s.converted, revenue: a.revenue + s.revenue, delivered: a.delivered + s.delivered }), { sent: 0, clicked: 0, converted: 0, revenue: 0, delivered: 0 }), [campaigns]);
  return (
    <div>
      <PageHeader title="캠페인" desc="LINE·WeChat·WhatsApp·알림톡·이메일을 한곳에서 운영해요. 나라별 메신저로 자동으로 나눠 보내고, 예약·재방문까지 이어졌는지 측정해요."
        actions={<Button icon={<Plus size={16} />} onClick={() => nav('/crm/campaigns/new')}>캠페인 만들기</Button>} />
      <div className="grid g4 mb16">
        <Card><Stat label="총 발송" value={compact(totals.sent)} unit="건" sub="모든 채널 누적" /></Card>
        <Card><Stat label="평균 클릭률" value={pct(totals.delivered ? totals.clicked / totals.delivered : 0)} /></Card>
        <Card><Stat label="전환" value={fmt(totals.converted)} unit="건" sub="클릭 후 목표 행동" /></Card>
        <Card><Stat label="전환 매출" value={won(totals.revenue)} /></Card>
      </div>
      <Card>
        <div className="flex between center wrap gap12">
          <Tabs value={ch} onChange={setCh} items={[{ value: 'all', label: '전체', count: campaigns.length }, { value: 'auto', label: '🌐 자동' }, { value: 'line', label: '🟢 LINE' }, { value: 'wechat', label: '💬 WeChat' }, { value: 'whatsapp', label: '📞 WhatsApp' }, { value: 'kakao_alimtalk', label: '💛 알림톡' }, { value: 'email', label: '📧 이메일·문자' }, { value: 'webhook', label: '🔗 웹훅' }]} />
          <div className="input-wrap" style={{ width: 240, marginBottom: 24 }}><Search size={16} /><input className="input sm" placeholder="캠페인 이름" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>캠페인</th><th>상태</th><th>발송 방식</th><th className="num">발송</th><th className="num">클릭률</th><th className="num">전환</th><th className="num">전환 매출</th><th>수정</th></tr></thead>
            <tbody>
              {rows.map(({ c, st }) => (
                <tr key={c.id} className="click" onClick={() => nav(`/crm/campaigns/${c.id}`)}>
                  <td><div className="flex center gap12"><IBox tone={CHANNELS[c.channel].color} size="sm">{CHANNELS[c.channel].emoji}</IBox><div><div className="strong">{c.name}</div><div className="flex gap6 mt4"><Badge>{CHANNELS[c.channel].short}</Badge>{c.abMode !== 'none' && <Badge tone="purple">{c.abMode === 'mab' ? 'MAB' : `A/B ${c.variants.length}안`}</Badge>}</div></div></div></td>
                  <td><CampaignStatusBadge s={c.status} /></td>
                  <td className="t6 muted">{deliveryText(c)}</td>
                  <td className="num">{st.sent ? fmt(st.sent) : '-'}</td>
                  <td className="num strong">{st.sent ? pct(st.ctr) : '-'}</td>
                  <td className="num">{st.sent ? fmt(st.converted) : '-'}</td>
                  <td className="num">{st.sent ? won(st.revenue) : '-'}</td>
                  <td className="muted t6">{timeAgo(c.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <Empty emoji="📭" title="캠페인이 없어요" action={<Button onClick={() => nav('/crm/campaigns/new')}>캠페인 만들기</Button>} />}
      </Card>
    </div>
  );
}
