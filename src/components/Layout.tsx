import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ChartColumn, ChevronDown, FileUp, FlaskConical, Funnel, House, Layers, Link2, Megaphone, Menu, Repeat, Search, Send, Settings,
  Sparkles, Target, UsersRound, Workflow, X,
} from 'lucide-react';
import { useStore } from '../store/store';
import { askAssistant, type ChatMsg } from '../engine/ai';
import { Badge, Button, cx } from './ui';
import { Logo } from './shared';

interface NavDef { to: string; label: string; icon: ReactNode }
const NAV: { title?: string; items: NavDef[] }[] = [
  { items: [{ to: '/', label: '홈', icon: <House size={19} /> }] },
  { title: '유치 성과', items: [
    { to: '/channels', label: '채널 성과', icon: <ChartColumn size={19} /> },
    { to: '/funnel', label: '유치 퍼널', icon: <Funnel size={19} /> },
    { to: '/links', label: '추적 링크·코드', icon: <Link2 size={19} /> },
  ] },
  { title: '환자 CRM', items: [
    { to: '/patients', label: '환자', icon: <UsersRound size={19} /> },
    { to: '/segments', label: '환자 그룹', icon: <Layers size={19} /> },
    { to: '/revisit', label: '재방문 분석', icon: <Repeat size={19} /> },
  ] },
  { title: '메시지 자동화', items: [
    { to: '/crm/campaigns', label: '캠페인', icon: <Megaphone size={19} /> },
    { to: '/crm/journeys', label: '사후관리 여정', icon: <Workflow size={19} /> },
    { to: '/crm/settings', label: '발송 설정', icon: <Send size={19} /> },
  ] },
  { title: '실험', items: [
    { to: '/experiments', label: '랜딩·상담 A/B', icon: <FlaskConical size={19} /> },
    { to: '/experiments/metrics', label: '지표 관리', icon: <Target size={19} /> },
  ] },
  { title: '병원', items: [
    { to: '/import', label: '데이터 가져오기', icon: <FileUp size={19} /> },
    { to: '/settings', label: '연동·설정', icon: <Settings size={19} /> },
  ] },
];

function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const loc = useLocation();
  const clinic = useStore((s) => s.settings.clinicName);
  const isActive = (to: string) => (to === '/' ? loc.pathname === '/' : to === '/experiments' ? loc.pathname === '/experiments' || /^\/experiments\/(new|e)/.test(loc.pathname) : loc.pathname.startsWith(to));
  return (
    <>
      <div className={cx('sidebar-backdrop', open && 'open')} onClick={onClose} />
      <aside className={cx('sidebar', open && 'open')}>
        <div className="brand"><Logo /><span className="brand-name">nudge</span><Badge tone="blue">메디</Badge></div>
        <div className="workspace">
          <div className="ibox sm" style={{ background: '#E8F3FF' }}>🏥</div>
          <div className="grow"><div className="t5 strong ellipsis">{clinic}</div><div className="t7 subtle">데모 · 가상 데이터</div></div>
          <ChevronDown size={16} color="var(--grey500)" />
        </div>
        <nav>
          {NAV.map((g, gi) => (
            <div key={gi} className="nav-group">
              {g.title && <div className="nav-group-title">{g.title}</div>}
              {g.items.map((it) => (
                <NavLink key={it.to} to={it.to} onClick={onClose} className={() => cx('nav-item', isActive(it.to) && 'active')}>{it.icon}<span>{it.label}</span></NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div style={{ marginTop: 'auto', paddingTop: 24 }}>
          <div className="box" style={{ background: 'linear-gradient(135deg,#E8F3FF,#F9F0FC)' }}>
            <div className="t6 strong flex center gap6"><Sparkles size={15} color="var(--blue500)" /> 넛지 AI</div>
            <div className="t7 muted mt4" style={{ lineHeight: 1.5 }}>"어느 채널을 줄일까?"처럼 물어보세요. 기여이익 기준으로 답해요.</div>
            <Button size="sm" variant="primary" full className="mt12" onClick={() => { useStore.getState().setAiOpen(true); onClose(); }}>물어보기</Button>
          </div>
        </div>
      </aside>
    </>
  );
}

function QuickSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('');
  const nav = useNavigate();
  const s = useStore();
  const items = useMemo(() => {
    const pages = NAV.flatMap((g) => g.items.map((i) => ({ label: i.label, sub: g.title ?? '메뉴', to: i.to, icon: '📄' })));
    const ents = [
      ...s.channels.map((c) => ({ label: c.name, sub: '유치 채널', to: `/channels/${c.id}`, icon: '📊' })),
      ...s.campaigns.map((c) => ({ label: c.name, sub: '캠페인', to: `/crm/campaigns/${c.id}`, icon: '📣' })),
      ...s.experiments.map((e) => ({ label: e.name, sub: `A/B 테스트 #${e.num}`, to: `/experiments/${e.id}`, icon: '🧪' })),
      ...s.segments.map((c) => ({ label: c.name, sub: '환자 그룹', to: `/segments?id=${c.id}`, icon: c.emoji })),
      ...s.journeys.map((j) => ({ label: j.name, sub: '사후관리 여정', to: `/crm/journeys/${j.id}`, icon: '🧭' })),
    ];
    const all = [...pages, ...ents];
    if (/^P-\d+$/i.test(q.trim())) all.unshift({ label: q.trim().toUpperCase(), sub: '환자 ID로 열기', to: `/patients/${q.trim().toUpperCase()}`, icon: '🧑' });
    return q ? all.filter((i) => (i.label + i.sub).toLowerCase().includes(q.toLowerCase()) || i.sub === '환자 ID로 열기').slice(0, 12) : pages.slice(0, 10);
  }, [q, s]);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open) { setQ(''); setTimeout(() => ref.current?.focus(), 30); } }, [open]);
  if (!open) return null;
  return (
    <div className="overlay" style={{ alignItems: 'flex-start', paddingTop: '12vh' }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ padding: 12, width: 'min(560px,100%)' }}>
        <div className="input-wrap"><Search size={18} /><input ref={ref} className="input" placeholder="메뉴, 채널, 캠페인, 환자 ID(P-241001)를 찾아보세요" value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && items[0]) { nav(items[0].to); onClose(); } if (e.key === 'Escape') onClose(); }} /></div>
        <div className="mt8" style={{ maxHeight: 400, overflow: 'auto' }}>
          {items.map((i) => (
            <div key={i.to + i.label} className="lrow click" onClick={() => { nav(i.to); onClose(); }}>
              <span style={{ fontSize: 18 }}>{i.icon}</span><div className="grow"><div className="lrow-title">{i.label}</div><div className="lrow-desc">{i.sub}</div></div>
            </div>
          ))}
          {!items.length && <div className="empty" style={{ padding: 32 }}>검색 결과가 없어요</div>}
        </div>
      </div>
    </div>
  );
}

const SUGGESTIONS = ['이번 분기 요약해줘', '어느 채널 예산을 줄여야 해?', '재방문은 어때?', '어디서 환자가 제일 많이 빠져?', '진행 중인 실험 결과 알려줘'];
function AIPanel() {
  const open = useStore((s) => s.aiOpen);
  const setOpen = useStore((s) => s.setAiOpen);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [source, setSource] = useState<'claude' | 'local' | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy]);
  if (!open) return null;
  const send = async (q: string) => {
    if (!q.trim() || busy) return;
    const next = [...msgs, { role: 'user' as const, content: q.trim() }];
    setMsgs(next); setText(''); setBusy(true);
    const r = await askAssistant(next);
    setSource(r.source);
    setMsgs([...next, { role: 'assistant', content: r.text }]);
    setBusy(false);
  };
  return (
    <div className="drawer" style={{ width: 'min(420px,100vw)' }}>
      <div className="drawer-head">
        <div className="flex center gap8"><Sparkles size={20} color="var(--blue500)" /><span className="t3">넛지 AI</span>
          {source && <Badge tone={source === 'claude' ? 'purple' : 'grey'}>{source === 'claude' ? 'Claude 연결됨' : '내장 분석 엔진'}</Badge>}</div>
        <Button variant="ghost" iconOnly size="sm" onClick={() => setOpen(false)}><X size={18} /></Button>
      </div>
      <div className="drawer-body col gap12">
        {!msgs.length && (
          <div className="fade-in">
            <div style={{ fontSize: 40 }}>✨</div>
            <div className="t2 mt8">무엇이든 물어보세요</div>
            <div className="muted mt8 t5">채널별 기여이익, 유치 퍼널, 재방문 데이터를 바탕으로 답하고 다음 행동을 제안해요.</div>
            <div className="col gap8 mt24">{SUGGESTIONS.map((sg) => <button key={sg} className="choice" style={{ padding: '12px 14px' }} onClick={() => send(sg)}><span className="t5">{sg}</span></button>)}</div>
          </div>
        )}
        {msgs.map((m, i) => <div key={i} className={cx('ai-msg', m.role === 'user' ? 'user' : 'bot')}>{m.content}</div>)}
        {busy && <div className="ai-msg bot ai-typing"><span /><span /><span /></div>}
        <div ref={endRef} />
      </div>
      <div style={{ padding: 16, borderTop: '1px solid var(--grey100)' }} className="flex gap8">
        <input className="input" placeholder="예: 에이전시 A를 줄이면 어떻게 돼?" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && send(text)} />
        <Button size="lg" onClick={() => send(text)} disabled={!text.trim() || busy}>보내기</Button>
      </div>
    </div>
  );
}

export default function Layout() {
  const [side, setSide] = useState(false);
  const [search, setSearch] = useState(false);
  const loc = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);
  return (
    <div className="app">
      <Sidebar open={side} onClose={() => setSide(false)} />
      <main className="main">
        <header className="topbar">
          <Button variant="ghost" iconOnly className="menu-btn" onClick={() => setSide(true)} aria-label="메뉴 열기"><Menu size={20} /></Button>
          <div className="searchbox" onClick={() => setSearch(true)}><Search size={16} />검색<span className="kbd">Ctrl K</span></div>
          <div className="grow" />
          <Button variant="white" size="sm" icon={<Sparkles size={15} color="var(--blue500)" />} onClick={() => useStore.getState().setAiOpen(true)}><span className="hide-sm">AI에게 물어보기</span></Button>
          <div className="avatar sm" title="김넛지 · 관리자">김</div>
        </header>
        <div className="content"><Outlet /></div>
      </main>
      <QuickSearch open={search} onClose={() => setSearch(false)} />
      <AIPanel />
    </div>
  );
}
