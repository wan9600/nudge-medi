import { useState } from 'react';
import { Plus, Trash } from 'lucide-react';
import { useStore } from '../../store/store';
import type { AlimtalkTemplate, ConnectedContent, Settings } from '../../data/types';
import { Badge, Banner, Button, Card, Code, Field, Modal, PageHeader, Switch, Tabs, toast } from '../../components/ui';
import { uid } from '../../lib/util';

const TPL: Record<AlimtalkTemplate['status'], [string, 'green' | 'orange' | 'red']> = { approved: ['승인', 'green'], reviewing: ['검수 중', 'orange'], rejected: ['반려', 'red'] };
const CH_LABEL: Record<string, string> = { line: '🟢 LINE', wechat: '💬 WeChat', whatsapp: '📞 WhatsApp', kakao: '💛 카카오', sms: '✉️ 문자', email: '📧 이메일' };
const SENDER: [keyof Settings['sender'], string, string][] = [
  ['line', 'LINE 공식계정', '일본·대만·태국 환자'], ['wechat', 'WeChat 공식계정', '중국 환자'], ['whatsapp', 'WhatsApp Business 번호', '영어권·동남아·홍콩'],
  ['kakaoChannel', '카카오톡 채널', '국내 연락처가 있는 환자 (알림톡)'], ['smsNumber', '문자 발신 번호', '사전 등록된 번호'], ['email', '발신 이메일', '견적서·사후관리 안내'],
];

export default function SendSettings() {
  const s = useStore();
  const st = s.settings;
  const [tab, setTab] = useState('fatigue');
  const [tpl, setTpl] = useState<AlimtalkTemplate | null>(null);
  const [cc, setCc] = useState<ConnectedContent | null>(null);
  const [testing, setTesting] = useState<string | null>(null);
  const saveToast = () => toast('저장했어요. 모든 캠페인과 여정에 바로 적용돼요');
  return (
    <div>
      <PageHeader title="발송 설정" desc="같은 환자에게 메시지가 너무 자주 가지 않게 하고, 환자가 사는 곳의 밤 시간을 피해서 보내요." />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'fatigue', label: '피로도 관리' }, { value: 'time', label: '발송 시간·속도' }, { value: 'sender', label: '발신 계정' }, { value: 'templates', label: '알림톡 템플릿' }, { value: 'content', label: '커넥티드 콘텐츠' }]} />
      {tab === 'fatigue' && (
        <Card title="전체 피로도 정책" sub="캠페인과 여정이 겹쳐도 한 환자가 받는 메시지 수를 제한해요" right={<Switch checked={st.fatigue.enabled} onChange={(enabled) => { s.setSettings({ fatigue: { ...st.fatigue, enabled } }); saveToast(); }} />}>
          <div className="col gap12" style={{ opacity: st.fatigue.enabled ? 1 : 0.4 }}>
            {([['maxPerDay', '환자 1명이 하루에 받는 최대 메시지'], ['maxPerWeek', '환자 1명이 일주일에 받는 최대 메시지']] as const).map(([k, label]) => (
              <div key={k} className="flex between center box"><span className="t5">{label}</span><span className="flex center gap8"><input className="input sm" type="number" style={{ width: 80 }} value={st.fatigue[k]} onChange={(e) => s.setSettings({ fatigue: { ...st.fatigue, [k]: Number(e.target.value) } })} onBlur={saveToast} />건</span></div>
            ))}
            <div className="t5 strong mt8">채널별 하루 최대</div>
            {Object.entries(st.fatigue.channels).map(([k, v]) => (
              <div key={k} className="flex between center box"><span className="t5">{CH_LABEL[k] ?? k}</span><span className="flex center gap8"><input className="input sm" type="number" style={{ width: 80 }} value={v} onChange={(e) => s.setSettings({ fatigue: { ...st.fatigue, channels: { ...st.fatigue.channels, [k]: Number(e.target.value) } } })} onBlur={saveToast} />건</span></div>
            ))}
            <div className="t6 subtle">예약 확정·내원 안내 같은 정보성 메시지는 캠페인에서 ‘전체 피로도 정책 따르기’를 꺼서 예외로 둘 수 있어요.</div>
          </div>
        </Card>
      )}
      {tab === 'time' && (
        <div className="col gap16">
          <Card title="밤 시간 발송 제한" sub="광고성 메시지는 밤에 보내지 않아요. 국내 법(오후 9시~오전 8시)을 기본으로 하고, 환자 현지 시간으로 계산할 수 있어요" right={<Switch checked={st.quiet.enabled} onChange={(enabled) => { s.setSettings({ quiet: { ...st.quiet, enabled } }); saveToast(); }} />}>
            <div className="flex gap8 center t5 wrap"><input className="input sm" type="time" style={{ width: 130 }} value={st.quiet.start} onChange={(e) => s.setSettings({ quiet: { ...st.quiet, start: e.target.value } })} />부터<input className="input sm" type="time" style={{ width: 130 }} value={st.quiet.end} onChange={(e) => s.setSettings({ quiet: { ...st.quiet, end: e.target.value } })} />까지 보내지 않아요</div>
            <div className="flex between center mt16"><div><div className="t5 strong">환자 현지 시간 기준</div><div className="t7 subtle">LA 환자에게 한국 시간 오전 10시는 현지 밤 5시예요. 켜두면 나라별 시간대로 계산해요</div></div><Switch checked={st.quiet.localTime} onChange={(localTime) => { s.setSettings({ quiet: { ...st.quiet, localTime } }); saveToast(); }} /></div>
          </Card>
          <Card title="발송 속도 제한" sub="메신저 API 한도를 넘지 않게 분당 발송량을 제한해요">
            <div className="flex gap8 center t5"><input className="input sm" type="number" style={{ width: 120 }} value={st.rateLimit} onChange={(e) => s.setSettings({ rateLimit: Number(e.target.value) })} onBlur={saveToast} />건 / 분</div>
          </Card>
        </div>
      )}
      {tab === 'sender' && (
        <Card title="발신 계정" sub="각 메신저의 비즈니스 계정을 연결해요">
          {SENDER.map(([k, label, help]) => <Field key={k} label={label} help={help}><input className="input" value={st.sender[k]} onChange={(e) => s.setSettings({ sender: { ...st.sender, [k]: e.target.value } })} /></Field>)}
          <div className="mt20"><Banner>WhatsApp·LINE·WeChat은 각 회사의 비즈니스 계정 심사와 메시지 템플릿 승인이 필요해요. 처음 연결할 때 1~2주 정도 걸릴 수 있어요.</Banner></div>
          <div className="flex mt24" style={{ justifyContent: 'flex-end' }}><Button onClick={saveToast}>저장하기</Button></div>
        </Card>
      )}
      {tab === 'templates' && (
        <Card title="알림톡 템플릿" sub="국내 연락처가 있는 환자에게 보내는 정보성 메시지예요. 카카오 검수를 통과해야 발송돼요" right={<Button size="sm" icon={<Plus size={14} />} onClick={() => setTpl({ id: uid('t'), code: '', name: '', body: '', status: 'reviewing', buttons: [] })}>템플릿 등록</Button>}>
          <table className="table"><thead><tr><th>템플릿</th><th>코드</th><th>상태</th><th>버튼</th></tr></thead>
            <tbody>{s.templates.map((t) => <tr key={t.id} className="click" onClick={() => setTpl(t)}><td className="strong">{t.name}</td><td className="mono t7">{t.code}</td><td><Badge tone={TPL[t.status][1]}>{TPL[t.status][0]}</Badge></td><td className="t6 muted">{t.buttons.join(', ')}</td></tr>)}</tbody></table>
        </Card>
      )}
      {tab === 'content' && (
        <Card title="커넥티드 콘텐츠" sub="보내는 순간 외부 API를 불러서 남은 예약 슬롯·재방문 혜택 같은 실시간 정보를 메시지에 넣어요. {{content.이름.필드}}로 써요."
          right={<Button size="sm" icon={<Plus size={14} />} onClick={() => setCc({ id: uid('cc'), name: '', url: 'https://', method: 'GET', ttl: 300, sample: '{\n  "value": "..."\n}' })}>API 추가</Button>}>
          <div className="col gap12">
            {s.contents.map((c) => {
              let keys: string[] = [];
              try { keys = Object.keys(JSON.parse(c.sample)); } catch { /* 샘플이 JSON이 아니면 표시만 생략 */ }
              return (
                <div key={c.id} className="box">
                  <div className="flex center gap8 wrap"><Badge tone="teal">{c.method}</Badge><span className="t5 strong">{c.name}</span><span className="mono t7 subtle grow ellipsis">{c.url}</span><span className="t7 subtle">캐시 {c.ttl}초</span>
                    <Button variant="white" size="sm" loading={testing === c.id} onClick={() => { setTesting(c.id); setTimeout(() => { setTesting(null); toast(`200 OK · ${c.name} 응답을 받았어요`); }, 700); }}>테스트</Button>
                    <Button variant="ghost" size="sm" onClick={() => setCc(c)}>편집</Button></div>
                  <div className="mt12"><Code lang="json">{c.sample}</Code></div>
                  {keys[0] && <div className="t7 subtle mt8">사용 예: {`{{content.${c.name}.${keys[0]}}}`}</div>}
                </div>
              );
            })}
          </div>
        </Card>
      )}
      <Modal open={!!tpl} onClose={() => setTpl(null)} title={tpl?.name || '알림톡 템플릿'} width={520}
        footer={tpl && <><Button variant="grey" size="lg" onClick={() => setTpl(null)}>닫기</Button><Button size="lg" disabled={!tpl.code || !tpl.name} onClick={() => { const isNew = !s.templates.some((t) => t.id === tpl.id); s.upsert('templates', tpl); setTpl(null); toast(isNew ? '검수를 요청했어요. 보통 1~2 영업일 걸려요' : '저장했어요'); }}>{s.templates.some((t) => t.id === tpl.id) ? '저장' : '검수 요청하기'}</Button></>}>
        {tpl && (<>
          <div className="grid g2" style={{ gap: 12 }}><Field label="템플릿 코드"><input className="input mono" value={tpl.code} onChange={(e) => setTpl({ ...tpl, code: e.target.value.toUpperCase() })} /></Field><Field label="이름"><input className="input" value={tpl.name} onChange={(e) => setTpl({ ...tpl, name: e.target.value })} /></Field></div>
          <Field label="본문" help="#{변수명} 형식으로 변수를 넣어요"><textarea className="textarea" rows={6} value={tpl.body} onChange={(e) => setTpl({ ...tpl, body: e.target.value })} /></Field>
          <Field label="버튼 (쉼표로 구분)"><input className="input" value={tpl.buttons.join(', ')} onChange={(e) => setTpl({ ...tpl, buttons: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} /></Field>
        </>)}
      </Modal>
      <Modal open={!!cc} onClose={() => setCc(null)} title="커넥티드 콘텐츠" width={560}
        footer={cc && <>{s.contents.some((x) => x.id === cc.id) && <Button variant="dangerWeak" size="lg" icon={<Trash size={15} />} onClick={() => { s.remove('contents', cc.id); setCc(null); }}>삭제</Button>}<Button size="lg" disabled={!cc.name} onClick={() => { try { JSON.parse(cc.sample); s.upsert('contents', cc); setCc(null); toast('저장했어요'); } catch { toast('샘플 응답이 올바른 JSON이 아니에요', '⚠️'); } }}>저장</Button></>}>
        {cc && (<>
          <div className="grid g2" style={{ gap: 12 }}><Field label="이름 (변수에서 쓸 이름)"><input className="input mono" value={cc.name} onChange={(e) => setCc({ ...cc, name: e.target.value })} /></Field><Field label="캐시 (초)"><input className="input" type="number" value={cc.ttl} onChange={(e) => setCc({ ...cc, ttl: Number(e.target.value) })} /></Field></div>
          <Field label="URL" help="{{patient.id}}, {{patient.lang}} 같은 변수를 쓸 수 있어요"><input className="input mono" value={cc.url} onChange={(e) => setCc({ ...cc, url: e.target.value })} /></Field>
          <Field label="샘플 응답 (미리보기용)"><textarea className="textarea code" rows={6} value={cc.sample} onChange={(e) => setCc({ ...cc, sample: e.target.value })} /></Field>
        </>)}
      </Modal>
    </div>
  );
}
