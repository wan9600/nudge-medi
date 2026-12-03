import { useCallback, useMemo, useRef, useState, type DragEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Background, Controls, Handle, MarkerType, Position, ReactFlow, ReactFlowProvider, addEdge, useEdgesState, useNodesState, useReactFlow,
  type Connection, type Edge, type Node, type NodeProps,
} from '@xyflow/react';
import { Pause, Play, Save, Trash } from 'lucide-react';
import { useStore } from '../../store/store';
import { CHANNELS, evLabel } from '../../data/catalog';
import type { Channel, JourneyNodeData, JourneyNodeKind } from '../../data/types';
import { Badge, Button, Empty, Field, Segmented, Switch, cx, toast } from '../../components/ui';
import { EventSelect } from '../../components/shared';
import { fmt, pct, uid } from '../../lib/util';

type StepNode = Node<JourneyNodeData, 'step'>;
const KIND: Record<JourneyNodeKind, { label: string; emoji: string; tone: string }> = {
  trigger: { label: '시작 조건', emoji: '⚡', tone: 'blue' }, wait: { label: '기다리기', emoji: '⏳', tone: 'grey' }, condition: { label: '조건 분기', emoji: '🔀', tone: 'orange' },
  split: { label: 'A/B 분기', emoji: '🧪', tone: 'purple' }, message: { label: '메시지 보내기', emoji: '💬', tone: 'blue' }, webhook: { label: '웹훅 호출', emoji: '🔗', tone: 'teal' },
  goal: { label: '목표', emoji: '🏁', tone: 'green' }, exit: { label: '여정 종료', emoji: '🚪', tone: 'grey' },
};
const PALETTE: { kind: JourneyNodeKind; channel?: Channel; label: string; emoji: string }[] = [
  { kind: 'trigger', label: '시작 조건', emoji: '⚡' }, { kind: 'wait', label: '기다리기', emoji: '⏳' }, { kind: 'condition', label: '조건 분기', emoji: '🔀' }, { kind: 'split', label: 'A/B 분기', emoji: '🧪' },
  { kind: 'message', channel: 'auto', label: '환자 메신저 (자동)', emoji: '🌐' }, { kind: 'message', channel: 'line', label: 'LINE', emoji: '🟢' }, { kind: 'message', channel: 'wechat', label: 'WeChat', emoji: '💬' },
  { kind: 'message', channel: 'whatsapp', label: 'WhatsApp', emoji: '📞' }, { kind: 'message', channel: 'kakao_alimtalk', label: '카카오 알림톡', emoji: '💛' }, { kind: 'message', channel: 'email', label: '이메일', emoji: '📧' }, { kind: 'webhook', label: '웹훅', emoji: '🔗' },
  { kind: 'goal', label: '목표', emoji: '🏁' }, { kind: 'exit', label: '여정 종료', emoji: '🚪' },
];
const defaults = (kind: JourneyNodeKind, channel?: Channel): JourneyNodeData => {
  switch (kind) {
    case 'trigger': return { kind, title: '예약 확정', event: 'booking' };
    case 'wait': return { kind, title: '1일 기다리기', waitValue: 1, waitUnit: 'days' };
    case 'condition': return { kind, title: '재방문 예약을 했나요?', condEvent: 'booking', condWithin: 7 };
    case 'split': return { kind, title: 'A/B 분기', splits: [50, 50] };
    case 'message': return { kind, title: `${CHANNELS[channel!].short} 보내기`, channel, message: '{{user.name}}님, 확인해보세요!' };
    case 'webhook': return { kind, title: '웹훅 호출', url: 'https://api.demo-clinic.example/hooks/' };
    case 'goal': return { kind, title: '재방문 예약', event: 'booking' };
    default: return { kind, title: '여정 종료' };
  }
};

function StepNodeView({ data, selected }: NodeProps<StepNode>) {
  const k = KIND[data.kind];
  const emoji = data.kind === 'message' && data.channel ? CHANNELS[data.channel].emoji : k.emoji;
  const sub = data.kind === 'trigger' ? (data.cohortId ? '코호트 진입 시' : `${evLabel(data.event ?? '')} 하면`)
    : data.kind === 'wait' ? `${data.waitValue}${{ minutes: '분', hours: '시간', days: '일' }[data.waitUnit ?? 'days']} 뒤 다음 단계로`
    : data.kind === 'condition' ? `${data.condWithin}일 안에 ${evLabel(data.condEvent ?? '')}`
    : data.kind === 'split' ? (data.splits ?? []).map((x, i) => `${String.fromCharCode(65 + i)} ${x}%`).join(' · ')
    : data.kind === 'message' ? CHANNELS[data.channel ?? 'auto'].label : data.kind === 'goal' ? `${evLabel(data.event ?? '')}을(를) 하면 달성` : data.kind === 'webhook' ? 'POST 요청' : '';
  const st = data.stats;
  return (
    <div className={cx('flow-node', selected && 'selected')}>
      {data.kind !== 'trigger' && <Handle type="target" position={Position.Top} />}
      <div className="flow-node-head">
        <div className={`ibox sm ${k.tone}`}>{emoji}</div>
        <div style={{ minWidth: 0 }}><div className="flow-node-type">{k.label}</div><div className="flow-node-title">{data.title}</div></div>
      </div>
      {sub && <div className="t7 subtle mt8">{sub}</div>}
      {st && <div className="flow-node-stats"><span>진입 <b>{fmt(st.entered)}</b></span>{st.converted !== undefined ? <span>전환 <b>{pct(st.converted / Math.max(1, st.entered))}</b></span> : <span>통과 <b>{fmt(st.passed)}</b></span>}</div>}
      {data.kind === 'condition' ? (<>
        <Handle type="source" id="yes" position={Position.Bottom} style={{ left: '28%' }} /><Handle type="source" id="no" position={Position.Bottom} style={{ left: '72%' }} />
        <div className="flex between t7 strong" style={{ marginTop: 8, padding: '0 14%' }}><span className="green">예</span><span className="red">아니오</span></div>
      </>) : data.kind === 'split' ? (
        (data.splits ?? []).map((_, i, arr) => <Handle key={i} type="source" id={String.fromCharCode(97 + i)} position={Position.Bottom} style={{ left: `${((i + 1) / (arr.length + 1)) * 100}%` }} />)
      ) : data.kind !== 'goal' && data.kind !== 'exit' && <Handle type="source" position={Position.Bottom} />}
    </div>
  );
}
const nodeTypes = { step: StepNodeView };

function Inspector({ node, onChange, onDelete }: { node: StepNode; onChange: (d: Partial<JourneyNodeData>) => void; onDelete: () => void }) {
  const d = node.data;
  const cohorts = useStore((s) => s.segments);
  return (
    <div className="col gap16">
      <div className="flex between center"><Badge tone="blue" lg>{KIND[d.kind].emoji} {KIND[d.kind].label}</Badge><Button variant="ghost" size="sm" iconOnly onClick={onDelete} aria-label="삭제"><Trash size={15} /></Button></div>
      <Field label="이름"><input className="input sm" value={d.title} onChange={(e) => onChange({ title: e.target.value })} /></Field>
      {d.kind === 'trigger' && (<>
        <Field label="언제 여정에 들어오나요?"><Segmented sm value={d.cohortId ? 'cohort' : 'event'} onChange={(v) => onChange(v === 'cohort' ? { cohortId: cohorts[0].id, event: undefined } : { cohortId: undefined, event: 'visit' })} options={[{ value: 'event', label: '이 일이 생기면' }, { value: 'cohort', label: '환자 그룹에 들어오면' }]} /></Field>
        {d.cohortId ? <Field label="환자 그룹"><select className="select sm" value={d.cohortId} onChange={(e) => onChange({ cohortId: e.target.value })}>{cohorts.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}</select></Field>
          : <Field label="이벤트"><EventSelect className="select sm" value={d.event ?? 'sign_up'} onChange={(event) => onChange({ event })} /></Field>}
      </>)}
      {d.kind === 'wait' && <Field label="기다릴 시간"><div className="flex gap8"><input className="input sm" type="number" min={1} style={{ width: 80 }} value={d.waitValue} onChange={(e) => onChange({ waitValue: Number(e.target.value) })} /><Segmented sm value={d.waitUnit ?? 'days'} onChange={(waitUnit) => onChange({ waitUnit })} options={[{ value: 'minutes', label: '분' }, { value: 'hours', label: '시간' }, { value: 'days', label: '일' }]} /></div></Field>}
      {d.kind === 'condition' && (<>
        <Field label="이 행동을 했나요?"><EventSelect className="select sm" value={d.condEvent ?? 'purchase'} onChange={(condEvent) => onChange({ condEvent })} /></Field>
        <Field label="확인 기간 (일)"><input className="input sm" type="number" min={1} value={d.condWithin} onChange={(e) => onChange({ condWithin: Number(e.target.value) })} /></Field>
        <div className="t7 subtle">왼쪽 연결점은 ‘예’, 오른쪽은 ‘아니오’ 경로예요.</div>
      </>)}
      {d.kind === 'split' && (
        <Field label="분기 비율" help="메시지·타이밍·채널을 나눠서 어떤 경로가 더 잘 전환되는지 실시간으로 검증해요">
          {(d.splits ?? []).map((v, i) => <div key={i} className="flex gap8 center"><Badge tone="purple">{String.fromCharCode(65 + i)}</Badge><input className="input sm" type="number" value={v} onChange={(e) => onChange({ splits: d.splits!.map((x, j) => (j === i ? Number(e.target.value) : x)) })} /><span>%</span></div>)}
          <div className="flex gap6"><Button variant="weak" size="sm" disabled={(d.splits?.length ?? 0) >= 4} onClick={() => { const n = (d.splits?.length ?? 0) + 1; onChange({ splits: Array.from({ length: n }, (_, i) => Math.floor(100 / n) + (i < 100 % n ? 1 : 0)) }); }}>경로 추가</Button>
            <span className={`t7 ${(d.splits ?? []).reduce((a, b) => a + b, 0) === 100 ? 'green' : 'red'}`}>합계 {(d.splits ?? []).reduce((a, b) => a + b, 0)}%</span></div>
        </Field>
      )}
      {d.kind === 'message' && (<>
        <Field label="채널"><select className="select sm" value={d.channel} onChange={(e) => onChange({ channel: e.target.value as Channel })}>{(Object.keys(CHANNELS) as Channel[]).filter((c) => c !== 'webhook').map((c) => <option key={c} value={c}>{CHANNELS[c].emoji} {CHANNELS[c].label}</option>)}</select></Field>
        <Field label="메시지 내용" help="{{user.name}} 같은 개인화 변수를 쓸 수 있어요"><textarea className="textarea" rows={4} value={d.message} onChange={(e) => onChange({ message: e.target.value })} /></Field>
      </>)}
      {d.kind === 'webhook' && <Field label="URL"><input className="input sm mono" value={d.url} onChange={(e) => onChange({ url: e.target.value })} /></Field>}
      {d.kind === 'goal' && <Field label="목표 이벤트"><EventSelect className="select sm" value={d.event ?? 'purchase'} onChange={(event) => onChange({ event })} /></Field>}
      {d.stats && <div className="box t6"><div className="strong mb8">이 단계 성과</div>진입 {fmt(d.stats.entered)}명 · 통과 {fmt(d.stats.passed)}명{d.stats.converted !== undefined && ` · 전환 ${fmt(d.stats.converted)}명`}</div>}
    </div>
  );
}

function Editor() {
  const { id } = useParams();
  const nav = useNavigate();
  const j = useStore((s) => s.journeys.find((x) => x.id === id));
  const upsert = useStore((s) => s.upsert);
  const rf = useReactFlow();
  const wrap = useRef<HTMLDivElement>(null);
  const initNodes = useMemo(() => (j?.nodes ?? []) as StepNode[], [j?.id]); // eslint-disable-line
  const initEdges = useMemo(() => (j?.edges ?? []).map((e) => ({ ...e, type: 'smoothstep', markerEnd: { type: MarkerType.ArrowClosed, color: '#B0B8C1' }, style: { stroke: '#B0B8C1', strokeWidth: 2 }, labelBgPadding: [6, 3] as [number, number], labelBgBorderRadius: 6, labelStyle: { fontWeight: 700, fontSize: 12 } })) as Edge[], [j?.id]); // eslint-disable-line
  const [nodes, setNodes, onNodesChange] = useNodesState<StepNode>(initNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initEdges);
  const [selId, setSelId] = useState<string | null>(null);
  const [name, setName] = useState(j?.name ?? '');
  const [reentry, setReentry] = useState(j?.reentry ?? { enabled: false, days: 30 });
  const onConnect = useCallback((c: Connection) => {
    const label = c.sourceHandle === 'yes' ? '예' : c.sourceHandle === 'no' ? '아니오' : c.sourceHandle && c.sourceHandle.length === 1 ? c.sourceHandle.toUpperCase() : undefined;
    setEdges((eds) => addEdge({ ...c, id: uid('e'), label, type: 'smoothstep', markerEnd: { type: MarkerType.ArrowClosed, color: '#B0B8C1' }, style: { stroke: '#B0B8C1', strokeWidth: 2 } }, eds));
  }, [setEdges]);
  const onDrop = (ev: DragEvent) => {
    ev.preventDefault();
    const raw = ev.dataTransfer.getData('application/nudge-node');
    if (!raw) return;
    const { kind, channel } = JSON.parse(raw) as { kind: JourneyNodeKind; channel?: Channel };
    const position = rf.screenToFlowPosition({ x: ev.clientX - 100, y: ev.clientY - 30 });
    const nid = uid('n');
    setNodes((ns) => [...ns, { id: nid, type: 'step', position, data: defaults(kind, channel) }]);
    setSelId(nid);
  };
  if (!j) return <Empty emoji="🤔" title="여정을 찾을 수 없어요" action={<Button onClick={() => nav('/crm/journeys')}>목록으로</Button>} />;
  const sel = nodes.find((n) => n.id === selId);
  const save = (status = j.status) => {
    const errs: string[] = [];
    if (!nodes.some((n) => n.data.kind === 'trigger')) errs.push('시작 조건이 필요해요');
    const orphans = nodes.filter((n) => n.data.kind !== 'trigger' && !edges.some((e) => e.target === n.id));
    if (orphans.length) errs.push(`연결되지 않은 단계가 ${orphans.length}개 있어요`);
    if (errs.length && status === 'running') { toast(errs[0], '⚠️'); return; }
    upsert('journeys', { ...j, name, reentry, status, updatedAt: Date.now(), nodes: nodes.map((n) => ({ id: n.id, type: 'step', position: n.position, data: n.data })), edges: edges.map((e) => ({ id: e.id, source: e.source, target: e.target, sourceHandle: e.sourceHandle ?? null, label: typeof e.label === 'string' ? e.label : undefined })) });
    toast(status === 'running' && j.status !== 'running' ? '여정을 시작했어요. 조건에 맞는 고객이 들어오기 시작해요' : '저장했어요');
  };
  return (
    <div style={{ paddingTop: 16 }}>
      <div className="flex center gap12 wrap mb16">
        <Button variant="ghost" size="sm" onClick={() => nav('/crm/journeys')}>← 사용자 여정</Button>
        <input className="input" style={{ maxWidth: 360, fontWeight: 700, fontSize: 18, background: 'transparent', border: '1px solid transparent' }} value={name} onChange={(e) => setName(e.target.value)} />
        <Badge tone={j.status === 'running' ? 'green' : 'grey'} dot={j.status === 'running'}>{j.status === 'running' ? '진행 중' : j.status === 'paused' ? '일시정지' : '작성 중'}</Badge>
        <span className="grow" />
        <span className="flex center gap8 t6"><Switch sm checked={reentry.enabled} onChange={(enabled) => setReentry({ ...reentry, enabled })} />재진입 {reentry.enabled && <><input className="input sm" type="number" style={{ width: 64 }} value={reentry.days} onChange={(e) => setReentry({ ...reentry, days: Number(e.target.value) })} />일마다</>}</span>
        <Button variant="white" icon={<Save size={15} />} onClick={() => save()}>저장</Button>
        {j.status === 'running' ? <Button variant="white" icon={<Pause size={15} />} onClick={() => save('paused')}>일시정지</Button> : <Button icon={<Play size={15} />} onClick={() => save('running')}>여정 시작하기</Button>}
      </div>
      <div className="flex gap12" style={{ height: 'calc(100vh - 160px)', minHeight: 560 }}>
        <div className="card pad16 col gap8 hide-sm" style={{ width: 200, flexShrink: 0, overflowY: 'auto' }}>
          <div className="t6 subtle mb8">끌어서 캔버스에 놓으세요</div>
          {PALETTE.map((p) => (
            <div key={p.label} className="palette-item" draggable onDragStart={(e) => { e.dataTransfer.setData('application/nudge-node', JSON.stringify({ kind: p.kind, channel: p.channel })); e.dataTransfer.effectAllowed = 'move'; }}>
              <span>{p.emoji}</span>{p.label}
            </div>
          ))}
        </div>
        <div ref={wrap} className="card pad0 grow" style={{ overflow: 'hidden', background: '#F9FAFB' }} onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }} onDrop={onDrop}>
          <ReactFlow nodes={nodes} edges={edges} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect} nodeTypes={nodeTypes}
            onNodeClick={(_, n) => setSelId(n.id)} onPaneClick={() => setSelId(null)} fitView fitViewOptions={{ padding: 0.2 }} deleteKeyCode={['Backspace', 'Delete']} minZoom={0.3}>
            <Background gap={20} color="#E5E8EB" />
            <Controls showInteractive={false} />
          </ReactFlow>
        </div>
        <div className="card pad16 hide-sm" style={{ width: 300, flexShrink: 0, overflowY: 'auto' }}>
          {sel ? <Inspector node={sel} onChange={(p) => setNodes((ns) => ns.map((n) => (n.id === sel.id ? { ...n, data: { ...n.data, ...p } } : n)))} onDelete={() => { setNodes((ns) => ns.filter((n) => n.id !== sel.id)); setEdges((es) => es.filter((e) => e.source !== sel.id && e.target !== sel.id)); setSelId(null); }} />
            : <div className="col gap12"><div className="t4">여정 설계 팁</div><div className="t6 muted" style={{ lineHeight: 1.7 }}>• 왼쪽 단계를 끌어다 놓고, 아래 연결점을 다음 단계로 이어주세요.<br />• 조건 분기는 ‘예/아니오’, A/B 분기는 경로별로 나뉘어요.<br />• 단계를 누르면 여기서 내용을 바꿀 수 있어요.<br />• 선택한 단계나 연결선은 Delete 키로 지울 수 있어요.<br />• 재진입을 켜면 여정을 마친 고객이 정한 주기마다 다시 들어와요.</div></div>}
        </div>
      </div>
    </div>
  );
}

export default function JourneyEditor() {
  return <ReactFlowProvider><Editor /></ReactFlowProvider>;
}
