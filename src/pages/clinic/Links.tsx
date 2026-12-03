import { useMemo, useState } from 'react';
import { Copy, Plus, Trash } from 'lucide-react';
import { useStore } from '../../store/store';
import { linkStats } from '../../engine/clinic';
import { KIND_META } from '../../data/catalog';
import type { TrackLink } from '../../data/types';
import { Badge, Banner, Button, Card, Field, Modal, PageHeader, confirmDialog, toast } from '../../components/ui';
import { copyText, dateFull, fmt, pct, uid, won } from '../../lib/util';

const withCode = (url: string, code: string) => (url.includes('{code}') ? url.replace('{code}', code) : url.includes(`=${code}`) ? url : `${url}${url.includes('?') ? '&' : '?'}ref=${code}`);

export default function Links() {
  const s = useStore();
  const stats = useMemo(() => linkStats(), [s.links, s.patientOverrides, s.extraPatients]);
  const [open, setOpen] = useState(false);
  const [d, setD] = useState<TrackLink>({ id: '', code: '', channelId: s.channels[0].id, name: '', landingUrl: 'https://demo-clinic.example/ja', createdAt: 0, clicks: 0 });
  const codeOk = /^[A-Z0-9-]{3,24}$/.test(d.code) && !s.links.some((l) => l.code === d.code);
  const ch = s.channels.find((c) => c.id === d.channelId);
  const suggest = (channelId: string) => {
    const c = s.channels.find((x) => x.id === channelId)!;
    const base = c.kind === 'agency' ? 'AG' : c.kind === 'influencer' ? 'INF' : c.kind === 'paid' ? 'AD' : c.kind === 'platform' ? 'PF' : 'WEB';
    return `${base}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  };
  return (
    <div>
      <PageHeader title="추적 링크·코드" desc="채널마다 전용 링크와 예약 코드를 나눠주면, 어떤 환자가 어디서 왔는지 병원이 직접 확인할 수 있어요. 에이전시 보고서에 기대지 않아도 돼요."
        actions={<Button icon={<Plus size={16} />} onClick={() => { const cid = s.channels[0].id; setD({ id: uid('l'), code: suggest(cid), channelId: cid, name: '', landingUrl: 'https://demo-clinic.example/ja', createdAt: Date.now(), clicks: 0 }); setOpen(true); }}>링크 만들기</Button>} />
      <Banner>환자가 상담 메시지에 예약 코드를 남기거나 링크로 들어오면 자동으로 채널이 기록돼요. 코드 없이 들어온 환자는 상담 담당자가 환자 화면에서 채널을 지정하면 돼요.</Banner>
      <Card className="mt16">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>코드</th><th>채널</th><th>링크</th><th className="num">클릭</th><th className="num">문의</th><th className="num">예약</th><th className="num">내원 환자</th><th className="num">누적 결제</th><th /></tr></thead>
            <tbody>
              {stats.map(({ link: l, ...x }) => {
                const c = s.channels.find((y) => y.id === l.channelId);
                const url = withCode(l.landingUrl, l.code);
                return (
                  <tr key={l.id}>
                    <td><div className="mono strong">{l.code}</div><div className="t7 subtle">{l.name} · {dateFull(l.createdAt)}</div></td>
                    <td>{c ? <Badge tone={KIND_META[c.kind].tone as 'blue'}>{KIND_META[c.kind].emoji} {c.name}</Badge> : '-'}</td>
                    <td style={{ maxWidth: 260 }}><div className="flex center gap6"><span className="mono t7 ellipsis">{url}</span><Button variant="ghost" size="sm" iconOnly aria-label="링크 복사" onClick={() => { copyText(url); toast('링크를 복사했어요'); }}><Copy size={13} /></Button></div></td>
                    <td className="num">{fmt(x.clicks)}</td>
                    <td className="num">{fmt(x.inquiries)}<div className="t7 subtle">{pct(x.clicks ? x.inquiries / x.clicks : 0, 1)}</div></td>
                    <td className="num">{fmt(x.bookings)}</td>
                    <td className="num strong">{fmt(x.patients)}</td>
                    <td className="num">{won(x.revenue)}</td>
                    <td><Button variant="ghost" size="sm" iconOnly aria-label="삭제" onClick={async () => { if (await confirmDialog({ title: `${l.code} 링크를 삭제할까요?`, desc: '이미 들어온 환자의 채널 기록은 그대로 남아요.', danger: true, confirmText: '삭제하기' })) { s.remove('links', l.id); toast('삭제했어요'); } }}><Trash size={14} /></Button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <Modal open={open} onClose={() => setOpen(false)} title="추적 링크 만들기" desc="에이전시·인플루언서에게는 코드를, 광고에는 링크를 주세요." width={560}
        footer={<><Button variant="grey" size="lg" onClick={() => setOpen(false)}>닫기</Button><Button size="lg" disabled={!codeOk || !d.name.trim()} onClick={() => { s.upsert('links', { ...d, createdAt: Date.now() }); setOpen(false); toast(`${d.code}를 만들었어요`); }}>만들기</Button></>}>
        <Field label="채널"><select className="select" value={d.channelId} onChange={(e) => setD({ ...d, channelId: e.target.value, code: suggest(e.target.value) })}>{s.channels.map((c) => <option key={c.id} value={c.id}>{KIND_META[c.kind].emoji} {c.name}</option>)}</select></Field>
        <Field label="이름"><input className="input" value={d.name} placeholder="예: 12월 리프팅 프로모션" onChange={(e) => setD({ ...d, name: e.target.value })} /></Field>
        <Field label="예약 코드" help={d.code && !codeOk ? '영어 대문자·숫자·-로 3~24자, 다른 코드와 겹치지 않아야 해요' : '환자가 상담할 때 이 코드를 말하면 채널이 기록돼요'}><input className={`input mono ${d.code && !codeOk ? 'error' : ''}`} value={d.code} onChange={(e) => setD({ ...d, code: e.target.value.toUpperCase() })} /></Field>
        <Field label="연결할 페이지"><input className="input mono" value={d.landingUrl} onChange={(e) => setD({ ...d, landingUrl: e.target.value })} /></Field>
        <div className="box mt16">
          <div className="t7 subtle">완성된 링크</div><div className="mono t6 mt4" style={{ wordBreak: 'break-all' }}>{withCode(d.landingUrl, d.code || 'CODE')}</div>
          {ch && (ch.kind === 'agency' || ch.kind === 'influencer') && <><div className="t7 subtle mt12">{ch.kind === 'agency' ? '에이전시' : '인플루언서'}에게 보낼 안내 문구</div><div className="t6 mt4">예약 문의 시 코드 <b>{d.code || 'CODE'}</b>를 남겨주세요. 코드로 확인된 환자만 정산 대상이에요.</div></>}
        </div>
      </Modal>
    </div>
  );
}
