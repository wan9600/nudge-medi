// 채널별 메시지 미리보기 (LINE · WeChat · WhatsApp · 알림톡 · 문자 · 이메일 · 웹훅)
import type { CSSProperties, ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import type { Channel, MessageContent } from '../data/types';
import { renderTemplate } from '../engine/campaigns';
import { Code } from './ui';
import { Logo } from './shared';

function StatusBar({ dark }: { dark?: boolean }) {
  return (
    <div className="phone-status" style={{ color: dark ? '#fff' : '#191F28' }}>
      <span>9:41</span>
      <span style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: 11 }}>●●● <span style={{ border: '1.5px solid currentColor', borderRadius: 3, width: 20, height: 10, display: 'inline-block' }} /></span>
    </div>
  );
}

interface ChatStyle { bg: string; header: string; headerColor: string; title: string; bubble: string; btn: CSSProperties; btnInside?: boolean; time?: string }
const STYLES: Record<'line' | 'wechat' | 'whatsapp', ChatStyle> = {
  line: { bg: '#8CABD8', header: '#2B3A55', headerColor: '#fff', title: '넛지 데모의원 (Official)', bubble: '#fff', btn: { background: '#F2F4F6', color: '#06C755', fontWeight: 700 }, btnInside: true },
  wechat: { bg: '#EDEDED', header: '#EDEDED', headerColor: '#191F28', title: '넛지 데모의원', bubble: '#fff', btn: { background: '#fff', color: '#576B95', borderTop: '1px solid #E5E5E5' }, btnInside: true },
  whatsapp: { bg: '#EFE7DD', header: '#075E54', headerColor: '#fff', title: 'Nudge Demo Clinic ✓', bubble: '#fff', btn: { background: '#fff', color: '#027EB5', fontWeight: 600, borderRadius: 8, boxShadow: '0 1px 1px rgba(0,0,0,.08)' } },
};

function ChatScreen({ kind, m }: { kind: keyof typeof STYLES; m: MessageContent }) {
  const s = STYLES[kind];
  const body = renderTemplate(m.body);
  const buttons = m.buttons ?? [];
  return (
    <div style={{ position: 'absolute', inset: 0, background: s.bg, display: 'flex', flexDirection: 'column' }}>
      <div style={{ background: s.header, color: s.headerColor }}><StatusBar dark={s.headerColor === '#fff'} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '2px 12px 10px' }}><ChevronLeft size={18} /><Logo size={26} /><b style={{ fontSize: 14 }}>{s.title}</b></div>
      </div>
      <div style={{ padding: 12, display: 'flex', gap: 8 }}>
        {kind !== 'whatsapp' && <div style={{ width: 32, height: 32, borderRadius: kind === 'line' ? 16 : 4, overflow: 'hidden', flexShrink: 0 }}><Logo size={32} /></div>}
        <div style={{ maxWidth: 230 }}>
          <div style={{ background: s.bubble, borderRadius: kind === 'whatsapp' ? '0 10px 10px 10px' : 14, overflow: 'hidden', boxShadow: '0 1px 1px rgba(0,0,0,.06)' }}>
            {m.imageUrl && <div style={{ height: 110, background: 'linear-gradient(135deg,#3182F6,#C9E2FF)', display: 'grid', placeItems: 'center', fontSize: 36 }}>✨</div>}
            <div style={{ padding: '10px 12px', fontSize: 13, lineHeight: 1.55, whiteSpace: 'pre-line', color: '#111' }}>{body || '내용을 입력해주세요'}
              {kind === 'whatsapp' && <div style={{ fontSize: 10, color: '#8696A0', textAlign: 'right', marginTop: 4 }}>10:02</div>}</div>
            {s.btnInside && buttons.map((b, i) => <div key={i} style={{ ...s.btn, padding: '9px 0', textAlign: 'center', fontSize: 13 }}>{b.text}</div>)}
          </div>
          {!s.btnInside && <div className="col gap4" style={{ marginTop: 4 }}>{buttons.map((b, i) => <div key={i} style={{ ...s.btn, padding: '8px 0', textAlign: 'center', fontSize: 13 }}>↗ {b.text}</div>)}</div>}
          {kind === 'line' && <div style={{ fontSize: 10, color: '#fff', marginTop: 4 }}>10:02</div>}
        </div>
      </div>
    </div>
  );
}

export function PhonePreview({ channel, m, caption }: { channel: Channel; m: MessageContent; caption?: ReactNode }) {
  const title = renderTemplate(m.title), body = renderTemplate(m.body);
  if (channel === 'webhook') {
    return (
      <div className="col gap12">
        <div className="t6 subtle">요청 미리보기</div>
        <div className="box"><span className="badge badge-teal">POST</span> <span className="mono" style={{ wordBreak: 'break-all' }}>{m.webhookUrl || 'https://'}</span></div>
        <Code lang="json">{renderTemplate(m.payload || '{}', { 'patient.id': 'P-241032', 'patient.link_code': 'AGA-CN' })}</Code>
        {caption}
      </div>
    );
  }
  let screen: ReactNode;
  if (channel === 'auto') {
    const kind = m.lang === 'zh' ? 'wechat' : m.lang === 'ja' || m.lang === 'zh-TW' || m.lang === 'th' ? 'line' : 'whatsapp';
    screen = <ChatScreen kind={kind} m={m} />;
  } else if (channel === 'line' || channel === 'wechat' || channel === 'whatsapp') {
    screen = <ChatScreen kind={channel} m={m} />;
  } else if (channel === 'sms') {
    screen = (
      <div style={{ position: 'absolute', inset: 0, background: '#fff' }}>
        <StatusBar />
        <div style={{ textAlign: 'center', borderBottom: '1px solid #F2F4F6', paddingBottom: 10 }}>
          <div style={{ width: 40, height: 40, borderRadius: 20, background: '#E5E8EB', margin: '0 auto', display: 'grid', placeItems: 'center' }}>🏥</div>
          <div style={{ fontSize: 12, marginTop: 4 }}>+82 0000-0000</div>
        </div>
        <div style={{ padding: 14 }}>
          <div style={{ fontSize: 11, color: '#8B95A1', textAlign: 'center', marginBottom: 8 }}>Text Message · Today 10:00</div>
          <div style={{ background: '#E9E9EB', borderRadius: 18, padding: '10px 14px', fontSize: 14, lineHeight: 1.5, whiteSpace: 'pre-line', maxWidth: '85%' }}>
            {m.isAd && '[AD] '}{body || '내용을 입력해주세요'}{m.isAd && '\nReply STOP to opt out'}
          </div>
        </div>
      </div>
    );
  } else if (channel === 'email') {
    screen = (
      <div style={{ position: 'absolute', inset: 0, background: '#fff' }}>
        <StatusBar />
        <div style={{ padding: '6px 16px', borderBottom: '1px solid #F2F4F6' }}>
          <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.4 }}>{title || '(제목 없음)'}</div>
          <div className="flex center gap8" style={{ marginTop: 8 }}><Logo size={28} /><div><div style={{ fontSize: 12, fontWeight: 600 }}>Nudge Demo Clinic</div><div style={{ fontSize: 11, color: '#8B95A1' }}>care@demo-clinic.example</div></div></div>
        </div>
        <div style={{ padding: 16, fontSize: 13, lineHeight: 1.7, whiteSpace: 'pre-line' }}>{body || '내용을 입력해주세요'}
          {(m.buttons ?? []).map((b, i) => <div key={i} style={{ marginTop: 14, background: '#3182F6', color: '#fff', borderRadius: 10, padding: '10px 0', textAlign: 'center', fontWeight: 700 }}>{b.text}</div>)}
        </div>
      </div>
    );
  } else {
    screen = (
      <div style={{ position: 'absolute', inset: 0, background: '#B2C7DA' }}>
        <StatusBar />
        <div style={{ padding: '6px 14px', fontWeight: 700, fontSize: 15 }}>넛지 데모의원</div>
        <div style={{ padding: '8px 12px', display: 'flex', gap: 8 }}>
          <div style={{ width: 34, height: 34, borderRadius: 13, flexShrink: 0, overflow: 'hidden' }}><Logo size={34} /></div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 12, marginBottom: 4 }}>넛지 데모의원</div>
            <div style={{ background: '#fff', borderRadius: 12, overflow: 'hidden', maxWidth: 220 }}>
              <div style={{ background: '#FEE500', padding: '8px 12px', fontSize: 13, fontWeight: 700 }}>알림톡 도착</div>
              <div style={{ padding: 12, fontSize: 13, lineHeight: 1.55, whiteSpace: 'pre-line' }}>{body || '내용을 입력해주세요'}</div>
              <div style={{ padding: '0 10px 10px' }} className="col gap6">
                {(m.buttons?.length ? m.buttons : [{ text: '자세히 보기', action: '' }]).map((b, i) => <div key={i} style={{ background: '#F2F4F6', borderRadius: 6, padding: '8px 0', textAlign: 'center', fontSize: 13 }}>{b.text}</div>)}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="col gap12 center">
      <div className="phone"><div className="phone-screen"><div className="phone-notch" />{screen}</div></div>
      {caption}
    </div>
  );
}
