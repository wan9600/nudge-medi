import { useState } from 'react';
import { useStore } from '../../store/store';
import { Badge, Banner, Button, Card, Code, Field, IBox, PageHeader, Segmented, Switch, Tabs, confirmDialog, toast } from '../../components/ui';

const INTEGRATIONS: { group: string; items: { key: string; name: string; emoji: string; desc: string }[] }[] = [
  { group: '메신저', items: [
    { key: 'line', name: 'LINE 공식계정', emoji: '🟢', desc: '일본·대만·태국 환자 메시지' }, { key: 'wechat', name: 'WeChat 공식계정', emoji: '💬', desc: '중국 환자 메시지' },
    { key: 'whatsapp', name: 'WhatsApp Business', emoji: '📞', desc: '영어권·동남아 환자 메시지' }, { key: 'kakao', name: '카카오 알림톡', emoji: '💛', desc: '국내 연락처 환자 안내' },
  ] },
  { group: '유입 데이터', items: [
    { key: 'meta_ads', name: 'Meta 광고', emoji: '📢', desc: '광고비를 채널 고정비로 자동 반영' }, { key: 'google_ads', name: 'Google 광고', emoji: '🔎', desc: '광고비 자동 반영' },
    { key: 'ga4', name: 'Google Analytics 4', emoji: '📊', desc: '랜딩 방문·문의 전환' }, { key: 'inbox_webhook', name: '상담 인박스 (웹훅)', emoji: '📥', desc: '상담 문의를 환자로 자동 등록' },
  ] },
  { group: '결제·진료', items: [
    { key: 'sheets', name: 'Google Sheets', emoji: '📗', desc: '결제 시트를 매일 가져오기' }, { key: 'emr', name: '전자차트 (EMR)', emoji: '🏥', desc: '내원·결제 자동 연동 (추후 지원)' },
  ] },
  { group: '협업', items: [{ key: 'slack', name: 'Slack', emoji: '💬', desc: '주간 채널 리포트·노쇼 알림' }] },
];

export default function Settings() {
  const s = useStore();
  const [tab, setTab] = useState('integrations');
  const st = s.settings;
  const ints = st.integrations;
  const toggle = (k: string, v: boolean) => { s.setSettings({ integrations: { ...ints, [k]: v } }); toast(v ? '연동했어요' : '연동을 해제했어요'); };
  const setPrivacy = (p: Partial<typeof st.privacy>) => { s.setSettings({ privacy: { ...st.privacy, ...p } }); toast('저장했어요'); };
  return (
    <div>
      <PageHeader title="연동·설정" desc="메신저, 광고, 결제 데이터를 연결하고 개인정보 처리 방식을 정해요." />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'integrations', label: '연동' }, { value: 'privacy', label: '개인정보·동의' }, { value: 'ai', label: 'AI·MCP' }, { value: 'members', label: '멤버' }, { value: 'workspace', label: '병원 정보' }]} />
      {tab === 'integrations' && (
        <div className="col gap24">
          {INTEGRATIONS.map((g) => (
            <div key={g.group}>
              <div className="section-title mb12">{g.group}</div>
              <div className="grid g3">
                {g.items.map((it) => (
                  <Card key={it.key} pad={16}>
                    <div className="flex center gap12"><IBox tone="grey">{it.emoji}</IBox><div className="grow"><div className="t5 strong">{it.name}</div><div className="t7 subtle">{it.desc}</div></div><Switch checked={!!ints[it.key]} disabled={it.key === 'emr'} onChange={(v) => toggle(it.key, v)} /></div>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      {tab === 'privacy' && (
        <div className="col gap16">
          <Banner>환자 개인정보와 건강 관련 정보는 법적 보호 대상이에요. 실제 도입 전에는 개인정보보호법·의료법 검토와 병원 내부 규정 확인이 필요해요. 이 화면은 그 결정을 제품에 반영하는 스위치예요.</Banner>
          <Card title="저장 범위">
            <div className="flex between center"><div><div className="t5 strong">시술은 분류만 저장하기</div><div className="t7 subtle">시술명·부위·진료 내용 대신 '리프팅' 같은 분류만 저장해요</div></div><Switch checked={st.privacy.categoryOnly} onChange={(categoryOnly) => setPrivacy({ categoryOnly })} /></div>
            <div className="divider" />
            <div className="flex between center"><div><div className="t5 strong">마케팅 메시지는 동의한 환자에게만</div><div className="t7 subtle">예약 안내 같은 정보성 메시지는 예외로 보내요</div></div><Switch checked={st.privacy.consentRequired} onChange={(consentRequired) => setPrivacy({ consentRequired })} /></div>
            <div className="divider" />
            <div className="flex between center"><div><div className="t5 strong">국외 메신저 이용 고지</div><div className="t7 subtle">LINE·WeChat·WhatsApp은 해외 사업자라 상담 시작 때 국외 이전을 안내해요</div></div><Switch checked={st.privacy.crossBorderNotice} onChange={(crossBorderNotice) => setPrivacy({ crossBorderNotice })} /></div>
            <div className="divider" />
            <div className="flex between center"><div><div className="t5 strong">보관 기간</div><div className="t7 subtle">마지막 내원 후 이 기간이 지나면 연락처를 지워요</div></div><Segmented sm value={st.privacy.retentionMonths} onChange={(retentionMonths) => setPrivacy({ retentionMonths })} options={[{ value: 12, label: '1년' }, { value: 36, label: '3년' }, { value: 60, label: '5년' }]} /></div>
          </Card>
          <Card title="과금 원칙">
            <div className="t5" style={{ lineHeight: 1.7 }}>넛지 메디는 <b>월 정액 구독</b>만 받아요. 환자 수나 결제액에 따라 수수료를 받으면 외국인환자 '유치(알선)' 행위로 볼 여지가 있고, 병원 편에서 채널을 중립적으로 평가하기도 어려워지기 때문이에요.</div>
          </Card>
        </div>
      )}
      {tab === 'ai' && (
        <div className="col gap16">
          <Card title="넛지 AI" sub="채널 성과 질문, 다국어 메시지 문구에 쓰여요">
            <Segmented value={st.aiProvider} onChange={(aiProvider) => { s.setSettings({ aiProvider }); toast('AI 설정을 바꿨어요'); }} options={[{ value: 'auto', label: 'Claude 연결 (서버 키가 있으면)' }, { value: 'local', label: '내장 분석 엔진만' }]} />
            <div className="t6 muted mt16" style={{ lineHeight: 1.7 }}>Claude를 쓰려면 개발 서버를 켜기 전에 <span className="mono">ANTHROPIC_API_KEY</span> 환경 변수를 설정하세요. 키는 서버에서만 읽고 브라우저로 보내지 않아요. AI에는 집계된 숫자만 보내고 환자 이름·연락처는 보내지 않아요.</div>
          </Card>
          <Card title="MCP 서버로 연결하기" sub="Claude 같은 AI 도구에서 채널 성과를 바로 물어볼 수 있어요" right={<Switch checked={!!ints.mcp} onChange={(v) => toggle('mcp', v)} />}>
            <Code lang="json">{JSON.stringify({ mcpServers: { 'nudge-medi': { url: 'https://mcp.nudge.example/v1', headers: { Authorization: 'Bearer ${NUDGE_API_KEY}' } } } }, null, 2)}</Code>
            <div className="t7 subtle mt8">예: "이번 달 에이전시별 1명당 기여이익을 슬랙에 공유해줘"</div>
          </Card>
        </div>
      )}
      {tab === 'members' && (
        <Card title="멤버" sub="원장·상담 코디네이터·마케터가 같은 숫자를 봐요" right={<Button size="sm" onClick={() => toast('초대 메일을 보냈어요')}>멤버 초대</Button>}>
          {[['김넛지', '관리자', '대표원장'], ['박서연', '편집자', '마케팅'], ['최하은', '편집자', '해외 상담 코디네이터 (일본어)'], ['이도윤', '편집자', '해외 상담 코디네이터 (중국어)'], ['정우진', '보기 전용', '경영지원 (정산)']].map(([n, r, t]) => (
            <div key={n} className="lrow"><div className="avatar sm">{n[0]}</div><div className="grow"><div className="lrow-title">{n}</div><div className="lrow-desc">{t}</div></div><Badge tone={r === '관리자' ? 'blue' : 'grey'}>{r}</Badge></div>
          ))}
        </Card>
      )}
      {tab === 'workspace' && (
        <Card title="병원 정보">
          <Field label="병원 이름"><input className="input" value={st.clinicName} onChange={(e) => s.setSettings({ clinicName: e.target.value })} /></Field>
          <Field label="통역 1회 비용 (원)" help="통역이 필요한 환자의 내원마다 비용으로 잡아요"><input className="input tnum" type="number" step={10000} value={st.interpreterCost} onChange={(e) => s.setSettings({ interpreterCost: Number(e.target.value) })} /></Field>
          <div className="divider" />
          <div className="flex between center"><div><div className="t5 strong">데모 데이터 초기화</div><div className="t7 subtle">바꾼 채널 조건·캠페인·환자 기록을 처음 상태로 되돌려요</div></div>
            <Button variant="dangerWeak" onClick={async () => { if (await confirmDialog({ title: '데모 데이터를 초기화할까요?', desc: '지금까지 바꾼 내용이 모두 사라져요.', danger: true, confirmText: '초기화하기' })) { s.reset(); toast('처음 상태로 되돌렸어요'); } }}>초기화</Button></div>
        </Card>
      )}
    </div>
  );
}
