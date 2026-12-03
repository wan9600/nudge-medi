import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useStore } from '../../store/store';
import { journeyTotals } from '../../engine/campaigns';
import { CHANNELS } from '../../data/catalog';
import type { Journey } from '../../data/types';
import { Badge, Button, Card, IBox, PageHeader } from '../../components/ui';
import { fmt, pct, timeAgo, uid } from '../../lib/util';

const STATUS: Record<Journey['status'], [string, 'green' | 'grey' | 'orange' | 'blue']> = { draft: ['작성 중', 'grey'], running: ['진행 중', 'green'], paused: ['일시정지', 'orange'], completed: ['종료', 'blue'] };

export default function Journeys() {
  const journeys = useStore((s) => s.journeys);
  const upsert = useStore((s) => s.upsert);
  const nav = useNavigate();
  const create = () => {
    const id = uid('j');
    upsert('journeys', { id, name: '새 사후관리 여정', desc: '', status: 'draft', reentry: { enabled: false, days: 30 }, goal: 'booking', createdAt: Date.now(), updatedAt: Date.now(),
      nodes: [{ id: 'n1', type: 'step', position: { x: 200, y: 0 }, data: { kind: 'trigger', title: '내원 (결제 완료)', event: 'visit' } }, { id: 'n2', type: 'step', position: { x: 200, y: 180 }, data: { kind: 'goal', title: '재방문 예약', event: 'booking' } }],
      edges: [{ id: 'n1-n2', source: 'n1', target: 'n2' }] });
    nav(`/crm/journeys/${id}`);
  };
  return (
    <div>
      <PageHeader title="사후관리 여정" desc="내원 다음 날 주의사항, 일주일 뒤 경과 확인, 석 달 뒤 재방문 안내처럼 이어지는 메시지를 드래그 앤 드롭으로 만들어요. 환자 나라에 맞는 메신저로 자동으로 나가요."
        actions={<Button icon={<Plus size={16} />} onClick={create}>여정 만들기</Button>} />
      <div className="grid g3">
        {journeys.map((j) => {
          const t = journeyTotals(j);
          const channels = [...new Set(j.nodes.filter((n) => n.data.kind === 'message').map((n) => n.data.channel!))];
          return (
            <Card key={j.id} onClick={() => nav(`/crm/journeys/${j.id}`)}>
              <div className="flex between center"><IBox tone="purple">🧭</IBox><Badge tone={STATUS[j.status][1]} dot={j.status === 'running'}>{STATUS[j.status][0]}</Badge></div>
              <div className="t3 mt12">{j.name}</div>
              <div className="t6 muted mt4" style={{ minHeight: 40 }}>{j.desc}</div>
              <div className="flex gap6 mt12 wrap">{channels.map((c) => <Badge key={c}>{CHANNELS[c].emoji} {CHANNELS[c].short}</Badge>)}{j.nodes.some((n) => n.data.kind === 'split') && <Badge tone="purple">A/B 분기</Badge>}{j.reentry.enabled && <Badge tone="teal">재진입 {j.reentry.days}일</Badge>}</div>
              <div className="divider" />
              <div className="grid g3" style={{ gap: 8 }}>
                <div><div className="t7 subtle">진입</div><div className="t4 tnum">{fmt(t.entered)}</div></div>
                <div><div className="t7 subtle">진행 중</div><div className="t4 tnum">{fmt(t.inProgress)}</div></div>
                <div><div className="t7 subtle">목표 달성</div><div className="t4 tnum blue">{pct(t.rate)}</div></div>
              </div>
              <div className="t7 subtle mt12">수정 {timeAgo(j.updatedAt)}</div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
