// 데모 워크스페이스 '넛지 데모의원' (가상의 외국인 환자 중심 피부과)의 초기 설정
import { DAY, HOUR } from '../lib/util';
import type {
  AcqChannel, AlimtalkTemplate, Campaign, ConnectedContent, Experiment, Journey, Metric, Segment, Settings, TrackLink,
} from './types';

export const ME = '김넛지';
const now = Date.now();
const ago = (d: number, h = 0) => now - d * DAY - h * HOUR;

export const seedChannels: AcqChannel[] = [
  { id: 'ag-cn', name: '에이전시 A · 중국', kind: 'agency', feeType: 'percent', feeRate: 30, monthlyCost: 0, discountRate: 10, feeOnRevisit: false, active: true, note: '의원 수수료 상한(30%)까지 받는 계약. 통역 동행 포함.' },
  { id: 'ag-jp', name: '에이전시 B · 일본', kind: 'agency', feeType: 'percent', feeRate: 20, monthlyCost: 0, discountRate: 5, feeOnRevisit: false, active: true, note: '첫 내원 결제액의 20%.' },
  { id: 'ag-sea', name: '에이전시 C · 동남아', kind: 'agency', feeType: 'percent', feeRate: 25, monthlyCost: 0, discountRate: 10, feeOnRevisit: false, active: true, note: '태국·베트남·싱가포르 담당.' },
  { id: 'pf', name: '미용의료 예약 플랫폼', kind: 'platform', feeType: 'percent', feeRate: 10, monthlyCost: 0, discountRate: 15, feeOnRevisit: false, active: true, note: '플랫폼 이벤트가로 노출돼서 할인 폭이 커요.' },
  { id: 'inf-jp', name: '인플루언서 A · 일본 (Instagram)', kind: 'influencer', feeType: 'none', feeRate: 0, monthlyCost: 4_000_000, discountRate: 10, feeOnRevisit: false, active: true, note: '월 2회 게시물 + 전용 할인 코드.' },
  { id: 'inf-cn', name: '인플루언서 B · 중국 (샤오홍슈)', kind: 'influencer', feeType: 'none', feeRate: 0, monthlyCost: 3_000_000, discountRate: 10, feeOnRevisit: false, active: true, note: '월 정액 계약, 체험 시술 1회 제공.' },
  { id: 'meta-jp', name: 'Meta 광고 · 일본어', kind: 'paid', feeType: 'none', feeRate: 0, monthlyCost: 3_500_000, discountRate: 0, feeOnRevisit: false, active: true, note: '리프팅·스킨부스터 캠페인.' },
  { id: 'google-en', name: 'Google 광고 · 영어', kind: 'paid', feeType: 'none', feeRate: 0, monthlyCost: 2_500_000, discountRate: 0, feeOnRevisit: false, active: true, note: '검색 광고 (미국·싱가포르·홍콩).' },
  { id: 'seo', name: '자체 홈페이지·다국어 블로그', kind: 'organic', feeType: 'none', feeRate: 0, monthlyCost: 800_000, discountRate: 0, feeOnRevisit: false, active: true, note: '번역·콘텐츠 제작비.' },
  { id: 'ref', name: '기존 환자 소개 코드', kind: 'referral', feeType: 'none', feeRate: 0, monthlyCost: 0, discountRate: 5, feeOnRevisit: false, active: true, note: '소개한 환자·소개받은 환자 모두 5% 할인.' },
];

const L = (id: string, code: string, channelId: string, name: string, landingUrl: string, d: number): TrackLink => ({ id, code, channelId, name, landingUrl, createdAt: ago(d), clicks: 0 });
export const seedLinks: TrackLink[] = [
  L('l1', 'AGA-CN', 'ag-cn', '에이전시 A 전용 예약 코드', 'https://demo-clinic.example/zh?ref=AGA-CN', 300),
  L('l2', 'AGB-JP', 'ag-jp', '에이전시 B 전용 예약 코드', 'https://demo-clinic.example/ja?ref=AGB-JP', 280),
  L('l3', 'AGC-SEA', 'ag-sea', '에이전시 C 전용 예약 코드', 'https://demo-clinic.example/en?ref=AGC-SEA', 260),
  L('l4', 'PF-BOOK', 'pf', '플랫폼 예약 연동', 'https://demo-clinic.example/booking?src=platform', 330),
  L('l5', 'INF-JP-A10', 'inf-jp', '인플루언서 A 할인 코드 (10%)', 'https://demo-clinic.example/ja?code=INF-JP-A10', 240),
  L('l6', 'INF-CN-B10', 'inf-cn', '인플루언서 B 할인 코드 (10%)', 'https://demo-clinic.example/zh?code=INF-CN-B10', 200),
  L('l7', 'META-JP-LIFT', 'meta-jp', 'Meta 리프팅 캠페인', 'https://demo-clinic.example/ja/lifting?utm_source=meta&utm_campaign=jp_lift', 210),
  L('l8', 'META-JP-SKIN', 'meta-jp', 'Meta 스킨부스터 캠페인', 'https://demo-clinic.example/ja/skin?utm_source=meta&utm_campaign=jp_skin', 150),
  L('l9', 'GGL-EN-01', 'google-en', 'Google 검색 광고', 'https://demo-clinic.example/en?utm_source=google&utm_campaign=en_search', 320),
  L('l10', 'WEB-ORG', 'seo', '홈페이지 상담 폼', 'https://demo-clinic.example/contact', 360),
  L('l11', 'REF', 'ref', '환자별 소개 코드 (REF-xxxx)', 'https://demo-clinic.example/r/{code}', 300),
];

export const seedSegments: Segment[] = [
  { id: 'sg-jp-revisit', name: '일본 · 90일 넘게 재방문 없음', emoji: '🇯🇵', desc: '마지막 내원 후 90일이 지난 일본 환자 (수신 동의)', conditions: [{ attr: 'country', op: 'in', values: ['일본'] }, { attr: 'daysSinceLastVisit', op: 'gte', values: ['90'] }, { attr: 'marketingConsent', op: 'is_true', values: [] }], createdAt: ago(60), updatedAt: ago(5) },
  { id: 'sg-revisit-90', name: '마지막 내원 90~180일', emoji: '⏰', desc: '다음 관리 시기가 된 환자', conditions: [{ attr: 'daysSinceLastVisit', op: 'gte', values: ['90'] }, { attr: 'daysSinceLastVisit', op: 'lte', values: ['180'] }], createdAt: ago(50), updatedAt: ago(3) },
  { id: 'sg-vip', name: '누적 300만 원 이상', emoji: '💎', desc: '누적 결제액이 300만 원 이상인 환자', conditions: [{ attr: 'totalPaid', op: 'gte', values: ['3000000'] }], createdAt: ago(80), updatedAt: ago(20) },
  { id: 'sg-booked', name: '예약만 하고 아직 안 온 환자', emoji: '📅', desc: '예약 확정 후 내원 전 단계', conditions: [{ attr: 'stageLabel', op: 'in', values: ['예약'] }], createdAt: ago(40), updatedAt: ago(40) },
  { id: 'sg-en', name: '영어권 환자', emoji: '🌏', desc: '미국·싱가포르·홍콩', conditions: [{ attr: 'country', op: 'in', values: ['미국', '싱가포르', '홍콩'] }], createdAt: ago(70), updatedAt: ago(70) },
  { id: 'sg-cn-agency', name: '중국 · 에이전시 A 유입', emoji: '🤝', desc: '수수료 30% 채널로 들어온 중국 환자', conditions: [{ attr: 'channelName', op: 'in', values: ['에이전시 A · 중국'] }], createdAt: ago(30), updatedAt: ago(30) },
];

export const seedMetrics: Metric[] = [
  { id: 'm_inquiry', name: '랜딩 → 문의 전환율', type: 'conversion', event: 'inquiry', desc: '랜딩 페이지 방문자 중 상담 문의를 남긴 비율', filters: [], createdAt: ago(200), sim: { base: 0.055 } },
  { id: 'm_booking', name: '문의 → 예약 전환율', type: 'conversion', event: 'booking', desc: '상담 문의 중 예약까지 확정된 비율', filters: [], createdAt: ago(200), sim: { base: 0.42 } },
  { id: 'm_visit', name: '예약 → 내원율', type: 'conversion', event: 'visit', desc: '예약한 환자 중 실제로 내원한 비율 (노쇼 반대)', filters: [], createdAt: ago(180), sim: { base: 0.93 } },
  { id: 'm_amount', name: '환자당 결제액', type: 'value', event: 'payment', prop: 'amount', desc: '내원 환자 1명의 평균 결제액 (원)', filters: [], createdAt: ago(180), sim: { base: 1_300_000, sd: 900_000 } },
  { id: 'm_revisit', name: '90일 내 재방문율', type: 'retention', event: 'revisit', days: 90, desc: '첫 내원 후 90일 안에 다시 온 비율', filters: [], createdAt: ago(150), sim: { base: 0.12 } },
  { id: 'm_reply', name: '메시지 답장률', type: 'conversion', event: 'consult', desc: '메시지를 받고 답장한 환자 비율', filters: [], createdAt: ago(120), sim: { base: 0.18 } },
];

const h = (who: string, action: string, at: number) => ({ who, action, at });
export const seedExperiments: Experiment[] = [
  {
    id: 'e1', num: 12, key: 'ja_landing_price', name: '일본어 랜딩: 가격 공개 vs 상담 후 안내', place: 'landing',
    hypothesis: '일본 환자는 가격을 미리 확인하고 싶어 해요. 시술별 가격을 공개하면 문의가 늘고, 상담 후 이탈도 줄 거예요.',
    type: 'url', status: 'running',
    variants: [{ key: 'A', name: '상담 후 가격 안내', weight: 50, url: 'https://demo-clinic.example/ja' }, { key: 'B', name: '시술별 가격 공개', weight: 50, url: 'https://demo-clinic.example/ja/price' }],
    traffic: 100, targeting: [{ attr: 'country', op: 'in', values: ['일본'] }], metricIds: ['m_inquiry', 'm_booking', 'm_amount'], primaryMetricId: 'm_inquiry',
    startAt: ago(16, 2), createdAt: ago(18), owner: '박서연', tags: ['랜딩', '일본'], sim: { lifts: [0, 0.21], dailyUsers: 900, seed: 1201 },
    history: [h('박서연', '실험을 시작했어요', ago(16, 2)), h('박서연', '실험을 만들었어요', ago(18))],
  },
  {
    id: 'e2', num: 11, key: 'zh_first_reply', name: '중국어 첫 상담 응답: 텍스트 vs 원장 소개 영상', place: 'consult',
    hypothesis: '첫 응답에 원장님 소개 영상을 보내면 신뢰가 생겨서 예약 전환이 오를 거예요.',
    type: 'ab', status: 'completed', winner: 'B',
    variants: [{ key: 'A', name: '텍스트 안내', weight: 50 }, { key: 'B', name: '원장 소개 영상 + 텍스트', weight: 50 }],
    traffic: 100, targeting: [{ attr: 'country', op: 'in', values: ['중국'] }], metricIds: ['m_booking', 'm_amount'], primaryMetricId: 'm_booking',
    startAt: ago(55), endAt: ago(33), createdAt: ago(56), owner: '최하은', tags: ['상담', '중국'], sim: { lifts: [0, 0.14], dailyUsers: 120, seed: 1102 },
    history: [h('최하은', 'B안을 기본 응답으로 적용하고 실험을 종료했어요', ago(33)), h('최하은', '실험을 시작했어요', ago(55))],
  },
  {
    id: 'e3', num: 13, key: 'booking_remind_count', name: '예약 후 리마인드 횟수 (1회 vs 3회)', place: 'message',
    hypothesis: '내원 7일 전·1일 전·당일 아침 세 번 알려주면 노쇼가 줄 거예요.',
    type: 'ab', status: 'running',
    variants: [{ key: 'A', name: '전날 1회', weight: 50 }, { key: 'B', name: '7일 전·전날·당일 3회', weight: 50 }],
    traffic: 100, targeting: [], metricIds: ['m_visit', 'm_amount'], primaryMetricId: 'm_visit',
    startAt: ago(9), createdAt: ago(10), owner: '김넛지', tags: ['노쇼', '메시지'], sim: { lifts: [0, 0.03], dailyUsers: 60, seed: 1303 },
    history: [h('김넛지', '실험을 시작했어요', ago(9))],
  },
  {
    id: 'e4', num: 14, key: 'en_landing_review_video', name: '영어 랜딩: 후기 영상을 맨 위로', place: 'landing',
    hypothesis: '영어권 방문자는 실제 후기를 먼저 봐야 문의를 남길 거예요.',
    type: 'ab', status: 'draft',
    variants: [{ key: 'A', name: '기존 (후기 하단)', weight: 50 }, { key: 'B', name: '후기 영상 상단', weight: 50 }],
    traffic: 100, targeting: [{ attr: 'country', op: 'in', values: ['미국', '싱가포르', '홍콩'] }], metricIds: ['m_inquiry'], primaryMetricId: 'm_inquiry',
    createdAt: ago(2), owner: '정우진', tags: ['랜딩', '영어권'], sim: { lifts: [0, 0.08], dailyUsers: 400, seed: 1404 }, history: [h('정우진', '실험을 만들었어요', ago(2))],
  },
  {
    id: 'e5', num: 10, key: 'line_revisit_mab', name: '재방문 메시지 소재 (LINE, MAB)', place: 'message',
    hypothesis: '할인보다 "다음 관리 시기" 안내나 원장 메시지가 일본 환자에게 더 잘 맞을 수 있어요. 가장 반응 좋은 소재로 자동으로 몰아줘요.',
    type: 'mab', status: 'running',
    variants: [{ key: 'A', name: '재방문 10% 혜택', weight: 34 }, { key: 'B', name: '다음 관리 시기 안내', weight: 33 }, { key: 'C', name: '원장 손편지 메시지', weight: 33 }],
    traffic: 100, targeting: [{ attr: 'country', op: 'in', values: ['일본', '대만'] }], metricIds: ['m_reply', 'm_booking'], primaryMetricId: 'm_reply',
    startAt: ago(12), createdAt: ago(13), owner: '최하은', tags: ['재방문', 'LINE'], sim: { lifts: [0, 0.12, 0.27], dailyUsers: 200, seed: 1005 },
    history: [h('최하은', 'MAB 테스트를 시작했어요', ago(12))],
  },
];

const rules = (o: Partial<Campaign['rules']> = {}): Campaign['rules'] => ({ dedupeDays: 7, useGlobalFatigue: true, rateLimit: 0, quietHours: true, quietStart: '21:00', quietEnd: '08:00', localTime: true, tags: [], ...o });
export const seedCampaigns: Campaign[] = [
  {
    id: 'cp1', name: '일본 환자 재방문 리마인드 (D+90)', channel: 'line', status: 'running',
    audience: { type: 'cohort', cohortId: 'sg-jp-revisit' }, delivery: { type: 'repeat', repeat: { everyWeeks: 1, days: [2], time: '11:00' } }, abMode: 'ab',
    variants: [
      { key: 'A', weight: 50, lang: 'ja', title: '', body: '{{patient.name}}様、前回の{{patient.last_treatment}}から3ヶ月が経ちました。次のケアにちょうど良い時期です。ご予約はこのトークからどうぞ😊', buttons: [{ text: '予約する', action: 'https://demo-clinic.example/ja/booking' }] },
      { key: 'B', weight: 50, lang: 'ja', title: '', body: '{{patient.name}}様、次のソウル旅行のご予定はありますか？再来院の方には{{content.coupon.amount}}の特典をご用意しています✨', buttons: [{ text: '空き状況を見る', action: 'https://demo-clinic.example/ja/booking' }] },
    ],
    rules: rules({ tags: ['재방문'] }), goal: { event: 'booking', hours: 168 }, createdAt: ago(40), updatedAt: ago(2), owner: '최하은',
    sim: { audience: 1300, seed: 21, ctr: 0.31, cvr: 0.09 },
  },
  {
    id: 'cp2', name: '중국 환자 귀국 후 사후관리 (WeChat)', channel: 'wechat', status: 'running',
    audience: { type: 'conditions', conditions: [{ attr: 'country', op: 'in', values: ['중국'] }] }, delivery: { type: 'event', trigger: { event: 'visit', filters: [], delayMin: 1440 } }, abMode: 'none',
    variants: [{ key: 'A', weight: 100, lang: 'zh', title: '', body: '{{patient.name}}您好，感谢您昨天来到{{clinic.name}}。术后注意事项已整理在下方链接，如有任何不适，请随时在这里联系我们。', buttons: [{ text: '查看注意事项', action: 'https://demo-clinic.example/zh/aftercare' }] }],
    rules: rules({ dedupeDays: 1, useGlobalFatigue: false, tags: ['사후관리'] }), goal: { event: 'consult', hours: 72 }, createdAt: ago(120), updatedAt: ago(10), owner: '최하은',
    sim: { audience: 1500, seed: 22, ctr: 0.42, cvr: 0.2 },
  },
  {
    id: 'cp3', name: '예약 확정 안내 (나라별 메신저 자동)', channel: 'auto', status: 'running',
    audience: { type: 'all' }, delivery: { type: 'event', trigger: { event: 'booking', filters: [], delayMin: 0 } }, abMode: 'none',
    variants: [{ key: 'A', weight: 100, lang: 'en', title: '', body: 'Hi {{patient.name}}, your appointment at {{clinic.name}} is confirmed for {{booking.date}} {{booking.time}} (KST). Reply here anytime if you need to change it.', buttons: [{ text: 'Directions', action: 'https://demo-clinic.example/map' }] }],
    rules: rules({ dedupeDays: 0, useGlobalFatigue: false, quietHours: false }), goal: { event: 'visit', hours: 1440 }, createdAt: ago(200), updatedAt: ago(30), owner: '김넛지',
    sim: { audience: 4200, seed: 23, ctr: 0.62, cvr: 0.93 },
  },
  {
    id: 'cp4', name: '영어권 연말 재방문 프로모션 (WhatsApp)', channel: 'whatsapp', status: 'scheduled',
    audience: { type: 'conditions', conditions: [{ attr: 'country', op: 'in', values: ['미국', '싱가포르', '홍콩'] }, { attr: 'visitCount', op: 'gte', values: ['1'] }, { attr: 'marketingConsent', op: 'is_true', values: [] }] },
    delivery: { type: 'once', sendAt: '2026-12-05T10:00' }, abMode: 'none',
    variants: [{ key: 'A', weight: 100, lang: 'en', isAd: true, title: '', body: 'Hi {{patient.name}} 👋 Visiting Seoul this winter? Returning patients get {{content.coupon.amount}} off their next treatment at {{clinic.name}} until Jan 31.', buttons: [{ text: 'Book a visit', action: 'https://demo-clinic.example/en/booking' }] }],
    rules: rules({ rateLimit: 500 }), goal: { event: 'booking', hours: 336 }, createdAt: ago(3), updatedAt: ago(1), owner: '김넛지',
    sim: { audience: 260, seed: 24, ctr: 0.35, cvr: 0.08 },
  },
  {
    id: 'cp5', name: '국내 연락처 환자 내원 안내 (알림톡)', channel: 'kakao_alimtalk', status: 'running',
    audience: { type: 'all' }, delivery: { type: 'api' }, abMode: 'none',
    variants: [{ key: 'A', weight: 100, lang: 'ko', templateCode: 'VISIT_REMIND_01', title: '내원 안내', body: '[넛지 데모의원] 내원 안내\n\n{{patient.name}}님, 내일 {{booking.time}} 예약이 있어요.\n▶ 위치: 강남구 (데모 주소)\n▶ 변경이 필요하면 아래 버튼을 눌러주세요.', buttons: [{ text: '예약 변경', action: 'https://demo-clinic.example/booking' }] }],
    rules: rules({ quietHours: false, useGlobalFatigue: false }), goal: { event: 'visit', hours: 48 }, createdAt: ago(150), updatedAt: ago(15), owner: '정우진',
    sim: { audience: 300, seed: 25, ctr: 0.4, cvr: 0.95 },
  },
  {
    id: 'cp6', name: '에이전시 예약 확정 전달 (웹훅)', channel: 'webhook', status: 'running',
    audience: { type: 'conditions', conditions: [{ attr: 'channelName', op: 'in', values: ['에이전시 A · 중국', '에이전시 B · 일본', '에이전시 C · 동남아'] }] },
    delivery: { type: 'event', trigger: { event: 'booking', filters: [], delayMin: 0 } }, abMode: 'none',
    variants: [{ key: 'A', weight: 100, title: '웹훅', body: '', webhookUrl: 'https://agency.example/hooks/demo-booking', payload: JSON.stringify({ patientId: '{{patient.id}}', code: '{{patient.link_code}}', bookingDate: '{{booking.date}}' }, null, 2) }],
    rules: rules({ quietHours: false, useGlobalFatigue: false }), goal: { event: 'visit', hours: 1440 }, createdAt: ago(180), updatedAt: ago(40), owner: '정우진',
    sim: { audience: 1600, seed: 26, ctr: 0.99, cvr: 0.9 },
  },
  {
    id: 'cp7', name: '만족 환자 소개 코드 (이메일)', channel: 'email', status: 'completed',
    audience: { type: 'conditions', conditions: [{ attr: 'visitCount', op: 'gte', values: ['1'] }, { attr: 'country', op: 'in', values: ['미국', '싱가포르', '홍콩', '일본'] }] },
    delivery: { type: 'once', sendAt: '2026-10-10T10:00' }, abMode: 'ab',
    variants: [
      { key: 'A', weight: 50, lang: 'en', title: 'Share {{clinic.name}} with a friend', body: 'Thank you for visiting us, {{patient.name}}! Share your code {{referral.code}} — you and your friend both get 5% off.' },
      { key: 'B', weight: 50, lang: 'en', title: 'A little thank-you from {{clinic.name}} 💌', body: '{{patient.name}}, friends you refer with {{referral.code}} get 5% off — and so do you on your next visit.' },
    ],
    rules: rules(), goal: { event: 'referral_inquiry', hours: 720 }, createdAt: ago(48), updatedAt: ago(30), owner: '박서연',
    sim: { audience: 900, seed: 27, ctr: 0.24, cvr: 0.05 },
  },
];

const node = (id: string, x: number, y: number, data: Journey['nodes'][number]['data']) => ({ id, type: 'step', position: { x: x * 1.15, y: y * 1.45 }, data });
const edge = (source: string, target: string, sourceHandle?: string, label?: string) => ({ id: `${source}-${target}`, source, target, sourceHandle: sourceHandle ?? null, label });
export const seedJourneys: Journey[] = [
  {
    id: 'j1', name: '귀국 후 사후관리', desc: '내원 다음 날부터 한 달 동안 환자의 메신저로 경과를 챙기고 다음 관리 시기를 안내해요.', status: 'running',
    reentry: { enabled: true, days: 60 }, goal: 'booking', createdAt: ago(160), updatedAt: ago(6),
    nodes: [
      node('n1', 220, 0, { kind: 'trigger', title: '내원 (결제 완료)', event: 'visit', stats: { entered: 1820, passed: 1820 } }),
      node('n2', 220, 130, { kind: 'wait', title: '1일 기다리기', waitValue: 1, waitUnit: 'days', stats: { entered: 1820, passed: 1810 } }),
      node('n3', 220, 260, { kind: 'message', title: '시술 후 주의사항', channel: 'auto', message: '{{patient.name}}, 오늘 주의할 점을 정리했어요', stats: { entered: 1810, passed: 1810, converted: 412 } }),
      node('n4', 220, 410, { kind: 'wait', title: '7일 기다리기', waitValue: 7, waitUnit: 'days', stats: { entered: 1810, passed: 1650 } }),
      node('n5', 220, 540, { kind: 'message', title: '경과 확인 · 사진 요청', channel: 'auto', message: '피부 상태는 어떠세요? 사진을 보내주시면 원장님이 확인해요', stats: { entered: 1650, passed: 1650, converted: 298 } }),
      node('n6', 220, 690, { kind: 'wait', title: '30일 기다리기', waitValue: 30, waitUnit: 'days', stats: { entered: 1650, passed: 1310 } }),
      node('n7', 220, 820, { kind: 'message', title: '다음 관리 시기 안내', channel: 'auto', message: '다음 관리는 이맘때가 좋아요', stats: { entered: 1310, passed: 1310, converted: 141 } }),
      node('n8', 220, 970, { kind: 'goal', title: '재방문 예약', event: 'booking', stats: { entered: 141, passed: 141 } }),
    ],
    edges: [edge('n1', 'n2'), edge('n2', 'n3'), edge('n3', 'n4'), edge('n4', 'n5'), edge('n5', 'n6'), edge('n6', 'n7'), edge('n7', 'n8')],
  },
  {
    id: 'j2', name: '재방문 유도 (D+90) A/B', desc: '마지막 내원 후 90일이 지난 환자에게 혜택형과 정보형 메시지를 나눠 보내요.', status: 'running',
    reentry: { enabled: true, days: 90 }, goal: 'booking', createdAt: ago(70), updatedAt: ago(4),
    nodes: [
      node('n1', 260, 0, { kind: 'trigger', title: '마지막 내원 90~180일 그룹 진입', cohortId: 'sg-revisit-90', stats: { entered: 760, passed: 760 } }),
      node('n2', 260, 130, { kind: 'condition', title: '최근 30일 안에 예약했나요?', condEvent: 'booking', condWithin: 30, stats: { entered: 760, passed: 760 } }),
      node('n3', 0, 280, { kind: 'exit', title: '여정 종료', stats: { entered: 64, passed: 64 } }),
      node('n4', 420, 280, { kind: 'split', title: 'A/B 분기', splits: [50, 50], stats: { entered: 696, passed: 696 } }),
      node('n5', 250, 430, { kind: 'message', title: '재방문 10% 혜택', channel: 'auto', message: '다시 오시면 10% 혜택을 드려요', stats: { entered: 348, passed: 348, converted: 31 } }),
      node('n6', 590, 430, { kind: 'message', title: '새 시술 소개', channel: 'auto', message: '이번 시즌 새로 들어온 관리를 소개해요', stats: { entered: 348, passed: 348, converted: 22 } }),
      node('n7', 420, 580, { kind: 'wait', title: '7일 기다리기', waitValue: 7, waitUnit: 'days', stats: { entered: 696, passed: 690 } }),
      node('n8', 420, 710, { kind: 'goal', title: '재방문 예약', event: 'booking', stats: { entered: 53, passed: 53 } }),
    ],
    edges: [edge('n1', 'n2'), edge('n2', 'n3', 'yes', '예'), edge('n2', 'n4', 'no', '아니오'), edge('n4', 'n5', 'a', 'A 50%'), edge('n4', 'n6', 'b', 'B 50%'), edge('n5', 'n7'), edge('n6', 'n7'), edge('n7', 'n8')],
  },
  {
    id: 'j3', name: '만족 환자 소개 코드', desc: '결제 2주 뒤, 경과가 좋은 환자에게 친구 소개 코드를 보내요.', status: 'draft',
    reentry: { enabled: false, days: 180 }, goal: 'referral_inquiry', createdAt: ago(1), updatedAt: ago(1),
    nodes: [
      node('n1', 200, 0, { kind: 'trigger', title: '결제', event: 'payment' }),
      node('n2', 200, 130, { kind: 'wait', title: '14일 기다리기', waitValue: 14, waitUnit: 'days' }),
      node('n3', 200, 260, { kind: 'message', title: '친구 소개 코드', channel: 'auto', message: '{{referral.code}}로 친구를 소개하면 둘 다 5% 할인' }),
      node('n4', 200, 410, { kind: 'goal', title: '소개 코드로 문의', event: 'referral_inquiry' }),
    ],
    edges: [edge('n1', 'n2'), edge('n2', 'n3'), edge('n3', 'n4')],
  },
];

export const seedTemplates: AlimtalkTemplate[] = [
  { id: 't1', code: 'BOOKING_CONFIRM_01', name: '예약 확정 안내', status: 'approved', body: '[넛지 데모의원] 예약이 확정됐어요\n\n#{환자명}님, #{예약일시} 예약이 확정됐어요.', buttons: ['예약 확인'] },
  { id: 't2', code: 'VISIT_REMIND_01', name: '내원 전날 안내', status: 'approved', body: '[넛지 데모의원] 내원 안내\n\n#{환자명}님, 내일 #{예약시간} 예약이 있어요.', buttons: ['예약 변경'] },
  { id: 't3', code: 'AFTERCARE_01', name: '시술 후 안내', status: 'reviewing', body: '[넛지 데모의원] 시술 후 안내\n\n#{환자명}님, 오늘 시술 후 주의사항을 안내해 드려요.', buttons: ['주의사항 보기'] },
];

export const seedContents: ConnectedContent[] = [
  { id: 'cc1', name: 'coupon', url: 'https://api.demo-clinic.example/revisit-benefit/{{patient.id}}', method: 'GET', ttl: 300, sample: JSON.stringify({ amount: '10%', expires: '2027-01-31' }, null, 2) },
  { id: 'cc2', name: 'booking', url: 'https://api.demo-clinic.example/slots?lang={{patient.lang}}', method: 'GET', ttl: 60, sample: JSON.stringify({ slots: 3, nextDate: '12/14' }, null, 2) },
];

export const seedSettings: Settings = {
  clinicName: '넛지 데모의원',
  interpreterCost: 50_000,
  fatigue: { enabled: true, maxPerDay: 2, maxPerWeek: 4, channels: { line: 2, wechat: 2, whatsapp: 2, kakao: 1, sms: 1, email: 2 } },
  quiet: { enabled: true, start: '21:00', end: '08:00', localTime: true },
  rateLimit: 3000,
  sender: { whatsapp: '+82 10-0000-0000 (데모)', line: '@demo-clinic-example', wechat: 'demo_clinic_example', kakaoChannel: '@넛지데모의원', smsNumber: '0000-0000', email: 'care@demo-clinic.example' },
  privacy: { categoryOnly: true, crossBorderNotice: true, retentionMonths: 36, consentRequired: true },
  integrations: { whatsapp: true, line: true, wechat: true, kakao: true, meta_ads: true, google_ads: true, ga4: true, inbox_webhook: false, emr: false, sheets: true, slack: true, mcp: false },
  aiProvider: 'auto',
};
