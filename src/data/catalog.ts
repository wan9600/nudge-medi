import type { Channel, ChannelKind, Lang, Messenger, Op, Stage } from './types';

/** 환자 여정 단계 (이벤트) — 트리거·전환 목표·지표에서 같이 써요 */
export const EVENTS = ['landing_view', 'inquiry', 'consult', 'booking', 'visit', 'payment', 'revisit', 'no_show', 'referral_inquiry'] as const;
export type EventKey = (typeof EVENTS)[number];
export const EVENT_LABEL: Record<string, string> = {
  landing_view: '랜딩 페이지 방문', inquiry: '상담 문의', consult: '상담 완료', booking: '예약 확정', visit: '내원',
  payment: '결제', revisit: '재방문 (2회차 이상)', no_show: '노쇼', referral_inquiry: '소개 코드로 문의',
};
export const evLabel = (k: string) => EVENT_LABEL[k] ?? k;

export const STAGES: Stage[] = ['inquiry', 'consult', 'booking', 'visit', 'payment'];
export const STAGE_LABEL: Record<Stage, string> = { inquiry: '문의', consult: '상담', booking: '예약', visit: '내원', payment: '결제' };

export interface CountryDef { name: string; flag: string; language: string; lang: Lang; messenger: Messenger; tz: string; utcOffset: number }
export const COUNTRIES: CountryDef[] = [
  { name: '중국', flag: '🇨🇳', language: '중국어', lang: 'zh', messenger: 'wechat', tz: 'Asia/Shanghai', utcOffset: 8 },
  { name: '일본', flag: '🇯🇵', language: '일본어', lang: 'ja', messenger: 'line', tz: 'Asia/Tokyo', utcOffset: 9 },
  { name: '대만', flag: '🇹🇼', language: '중국어(번체)', lang: 'zh-TW', messenger: 'line', tz: 'Asia/Taipei', utcOffset: 8 },
  { name: '미국', flag: '🇺🇸', language: '영어', lang: 'en', messenger: 'whatsapp', tz: 'America/Los_Angeles', utcOffset: -8 },
  { name: '태국', flag: '🇹🇭', language: '태국어', lang: 'th', messenger: 'line', tz: 'Asia/Bangkok', utcOffset: 7 },
  { name: '베트남', flag: '🇻🇳', language: '베트남어', lang: 'vi', messenger: 'whatsapp', tz: 'Asia/Ho_Chi_Minh', utcOffset: 7 },
  { name: '싱가포르', flag: '🇸🇬', language: '영어', lang: 'en', messenger: 'whatsapp', tz: 'Asia/Singapore', utcOffset: 8 },
  { name: '홍콩', flag: '🇭🇰', language: '중국어(번체)', lang: 'zh-TW', messenger: 'whatsapp', tz: 'Asia/Hong_Kong', utcOffset: 8 },
];
export const countryDef = (n: string) => COUNTRIES.find((c) => c.name === n);
export const flagOf = (n: string) => countryDef(n)?.flag ?? '🌐';

export const CATEGORIES = ['레이저 토닝·색소', '리프팅 (초음파·고주파)', '스킨부스터·재생', '보톡스·필러', '여드름·흉터'];

export const MESSENGER_LABEL: Record<Messenger, string> = { whatsapp: 'WhatsApp', line: 'LINE', wechat: 'WeChat', kakao: '카카오톡' };

export const KIND_META: Record<ChannelKind, { label: string; emoji: string; tone: string }> = {
  agency: { label: '유치 에이전시', emoji: '🤝', tone: 'orange' },
  platform: { label: '예약 플랫폼', emoji: '📱', tone: 'purple' },
  influencer: { label: '인플루언서', emoji: '🌟', tone: 'yellow' },
  paid: { label: '유료 광고', emoji: '📢', tone: 'blue' },
  organic: { label: '자체 홈페이지·검색', emoji: '🔎', tone: 'teal' },
  referral: { label: '기존 환자 소개', emoji: '💌', tone: 'green' },
};

export interface AttrDef { key: string; label: string; type: 'string' | 'number' | 'boolean' | 'version'; options?: string[]; group: string }
export const USER_ATTRS: AttrDef[] = [
  { key: 'country', label: '국가', type: 'string', options: COUNTRIES.map((c) => c.name), group: '환자' },
  { key: 'language', label: '언어', type: 'string', options: [...new Set(COUNTRIES.map((c) => c.language))], group: '환자' },
  { key: 'messenger', label: '사용 메신저', type: 'string', options: ['whatsapp', 'line', 'wechat', 'kakao'], group: '환자' },
  { key: 'gender', label: '성별', type: 'string', options: ['여성', '남성'], group: '환자' },
  { key: 'ageGroup', label: '연령대', type: 'string', options: ['20대', '30대', '40대', '50대 이상'], group: '환자' },
  { key: 'channelName', label: '유입 채널', type: 'string', group: '유치' },
  { key: 'linkCode', label: '추적 코드', type: 'string', group: '유치' },
  { key: 'category', label: '시술 분류', type: 'string', options: CATEGORIES, group: '진료' },
  { key: 'stageLabel', label: '현재 단계', type: 'string', options: ['문의', '상담', '예약', '내원', '결제'], group: '진료' },
  { key: 'visitCount', label: '내원 횟수', type: 'number', group: '진료' },
  { key: 'daysSinceLastVisit', label: '마지막 내원 후 일수', type: 'number', group: '진료' },
  { key: 'totalPaid', label: '누적 결제액 (원)', type: 'number', group: '진료' },
  { key: 'interpreter', label: '통역 필요', type: 'boolean', group: '진료' },
  { key: 'marketingConsent', label: '마케팅 수신 동의', type: 'boolean', group: '동의' },
  { key: 'patientId', label: '환자 ID', type: 'string', group: '환자' },
];
export const attrDef = (k: string) => USER_ATTRS.find((a) => a.key === k);
export const GROUPABLE = ['country', 'channelName', 'category', 'messenger', 'ageGroup'];
export const GROUP_LABEL: Record<string, string> = { country: '국가', channelName: '유입 채널', category: '시술 분류', messenger: '메신저', ageGroup: '연령대' };

export const OP_LABEL: Record<Op, string> = {
  in: '다음 중 하나', not_in: '다음 중 하나도 아님', gte: '이상', lte: '이하', contains: '포함',
  is_true: '예', is_false: '아니오', ver_gte: '버전 이상', ver_lte: '버전 이하',
};
export function opsFor(type: string): Op[] {
  if (type === 'number') return ['gte', 'lte', 'in'];
  if (type === 'boolean') return ['is_true', 'is_false'];
  if (type === 'version') return ['ver_gte', 'ver_lte', 'in'];
  return ['in', 'not_in', 'contains'];
}

/** 메시지 발송 채널. messenger가 있으면 그 메신저를 쓰는 환자에게만 닿아요 */
export const CHANNELS: Record<Channel, { label: string; short: string; emoji: string; color: string; desc: string; messenger?: Messenger | 'any' }> = {
  auto: { label: '환자 메신저 자동 선택', short: '자동', emoji: '🌐', color: 'blue', desc: '나라별로 쓰는 메신저(LINE·WeChat·WhatsApp)로 알아서 보내요', messenger: 'any' },
  line: { label: 'LINE 공식계정', short: 'LINE', emoji: '🟢', color: 'green', desc: '일본·대만·태국 환자에게', messenger: 'line' },
  wechat: { label: 'WeChat 공식계정', short: 'WeChat', emoji: '💬', color: 'teal', desc: '중국 환자에게', messenger: 'wechat' },
  whatsapp: { label: 'WhatsApp Business', short: 'WhatsApp', emoji: '📞', color: 'green', desc: '영어권·동남아·홍콩 환자에게', messenger: 'whatsapp' },
  kakao_alimtalk: { label: '카카오 알림톡', short: '알림톡', emoji: '💛', color: 'yellow', desc: '국내 연락처가 있는 환자에게 (예약 안내 등 정보성)', messenger: 'kakao' },
  sms: { label: '국제 문자 (SMS)', short: '문자', emoji: '✉️', color: 'grey', desc: '메신저가 없는 환자에게 확실하게' },
  email: { label: '이메일', short: '이메일', emoji: '📧', color: 'purple', desc: '견적서·사후관리 안내처럼 긴 내용을' },
  webhook: { label: '웹훅', short: '웹훅', emoji: '🔗', color: 'teal', desc: '상담 인박스·에이전시 시스템으로 이벤트를 넘겨요' },
};

export const LANG_LABEL: Record<Lang, string> = { ja: '일본어', zh: '중국어(간체)', 'zh-TW': '중국어(번체)', en: '영어', th: '태국어', vi: '베트남어', ko: '한국어' };

export const PERSONALIZE_VARS = [
  { key: 'patient.name', label: '환자 이름', sample: 'Sato Yui' },
  { key: 'patient.last_treatment', label: '지난 시술', sample: '스킨부스터·재생' },
  { key: 'clinic.name', label: '병원 이름', sample: '넛지 데모의원' },
  { key: 'booking.date', label: '예약 날짜', sample: '12/14' },
  { key: 'booking.time', label: '예약 시간', sample: '14:30' },
  { key: 'referral.code', label: '소개 코드', sample: 'DEMO-YUI-7K' },
  { key: 'content.coupon.amount', label: '재방문 혜택 (커넥티드)', sample: '10%' },
  { key: 'content.booking.slots', label: '남은 예약 슬롯 (커넥티드)', sample: '3' },
];
