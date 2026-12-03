import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Megaphone, Plus } from 'lucide-react';
import { useStore } from '../../store/store';
import { patients, segmentMembers } from '../../engine/clinic';
import { flagOf } from '../../data/catalog';
import type { Segment } from '../../data/types';
import { Badge, Button, Card, Field, IBox, Modal, PageHeader, confirmDialog, toast } from '../../components/ui';
import { CondChips, ConditionEditor } from '../../components/shared';
import { fmt, pct, timeAgo, uid } from '../../lib/util';

export default function Segments() {
  const s = useStore();
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const [edit, setEdit] = useState<Segment | null>(null);
  useEffect(() => { const id = sp.get('id'); if (id) { const sg = s.segments.find((x) => x.id === id); if (sg) setEdit(sg); } }, [sp]); // eslint-disable-line
  const total = patients().length;
  const counts = useMemo(() => new Map(s.segments.map((g) => [g.id, segmentMembers(g.conditions).length])), [s.segments, s.patientOverrides, s.extraPatients]);
  const members = useMemo(() => (edit ? segmentMembers(edit.conditions) : []), [edit]);
  const close = () => { setEdit(null); if (sp.get('id')) setSp({}); };
  return (
    <div>
      <PageHeader title="환자 그룹" desc="국가·유입 채널·내원 시기 같은 조건으로 환자를 묶어요. 조건에 맞는 환자는 자동으로 바뀌고, 캠페인과 여정에서 바로 쓸 수 있어요."
        actions={<Button icon={<Plus size={16} />} onClick={() => setEdit({ id: uid('sg-'), name: '', emoji: '👥', desc: '', conditions: [{ attr: 'country', op: 'in', values: ['일본'] }], createdAt: Date.now(), updatedAt: Date.now() })}>그룹 만들기</Button>} />
      <div className="grid g3">
        {s.segments.map((g) => {
          const n = counts.get(g.id) ?? 0;
          return (
            <Card key={g.id} onClick={() => setEdit(g)}>
              <div className="flex center gap12"><IBox tone="grey" size="lg">{g.emoji}</IBox><div className="grow"><div className="t4 ellipsis">{g.name}</div><div className="t7 subtle">수정 {timeAgo(g.updatedAt)}</div></div></div>
              <div className="t6 muted mt12" style={{ minHeight: 40 }}>{g.desc}</div>
              <div className="mt8"><CondChips conds={g.conditions} /></div>
              <div className="flex between center mt16"><div><span className="t2 tnum">{fmt(n)}</span><span className="muted"> 명</span></div><Badge tone="blue">전체의 {pct(n / total)}</Badge></div>
            </Card>
          );
        })}
      </div>
      <Modal open={!!edit} onClose={close} title={edit && s.segments.some((x) => x.id === edit.id) ? '환자 그룹 수정' : '새 환자 그룹'} width={680}
        footer={edit && <>
          {s.segments.some((x) => x.id === edit.id) && <Button variant="dangerWeak" size="lg" onClick={async () => { const g = edit; close(); if (await confirmDialog({ title: `'${g.name}' 그룹을 삭제할까요?`, desc: '이 그룹을 쓰는 캠페인은 대상이 비게 돼요.', danger: true, confirmText: '삭제하기' })) { s.remove('segments', g.id); toast('삭제했어요'); } }}>삭제</Button>}
          {s.segments.some((x) => x.id === edit.id) && <Button variant="weak" size="lg" icon={<Megaphone size={16} />} onClick={() => nav(`/crm/campaigns/new?cohort=${edit.id}`)}>메시지 보내기</Button>}
          <Button size="lg" disabled={!edit.name.trim()} onClick={() => { s.upsert('segments', { ...edit, updatedAt: Date.now() }); toast('저장했어요'); close(); }}>저장하기</Button></>}>
        {edit && (<>
          <div className="grid" style={{ gridTemplateColumns: '72px 1fr', gap: 12 }}>
            <Field label="아이콘"><input className="input" style={{ textAlign: 'center', fontSize: 20 }} maxLength={4} value={edit.emoji} onChange={(e) => setEdit({ ...edit, emoji: e.target.value })} /></Field>
            <Field label="이름"><input className="input" value={edit.name} placeholder="예: 대만 · 리프팅 · 6개월 미재방문" onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
          </div>
          <Field label="설명"><input className="input" value={edit.desc} onChange={(e) => setEdit({ ...edit, desc: e.target.value })} /></Field>
          <Field label="조건 (모두 만족)"><ConditionEditor conds={edit.conditions} onChange={(conditions) => setEdit({ ...edit, conditions })} /></Field>
          <div className="box blue mt20 flex between center"><span className="t5">지금 조건에 맞는 환자</span><span className="t3 tnum">{fmt(members.length)}명</span></div>
          <div className="mt12">{members.slice(0, 5).map((p) => <div key={p.id} className="flex center gap8 t6" style={{ padding: '5px 0' }}><span>{flagOf(p.country)}</span><b>{p.name}</b><span className="subtle">{p.id} · {p.channelName} · {p.visitCount}회 내원</span></div>)}</div>
        </>)}
      </Modal>
    </div>
  );
}
