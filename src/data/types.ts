// ---------- 타겟팅 조건 ----------
export type Op = 'in' | 'not_in' | 'gte' | 'lte' | 'contains' | 'is_true' | 'is_false' | 'ver_gte' | 'ver_lte';
export interface Condition { attr: string; op: Op; values: string[] }

// ---------- 환자 ----------
export type Messenger = 'whatsapp' | 'line' | 'wechat' | 'kakao';
export type Stage = 'inquiry' | 'consult' | 'booking' | 'visit' | 'payment';
export interface Visit { at: number; amount: number; category: string; revisit: boolean }
export interface Patient {
  id: string;
  name: string;
  gender: '여성' | '남성';
  ageGroup: string;
  country: string;
  language: string;
  messenger: Messenger;
  channelId: string;
  linkCode: string;
  category: string;
  inquiryAt: number;
  consultAt?: number;
  bookingAt?: number;
  /** 예약된 내원 예정일 (아직 오지 않았으면 미래 시각) */
  visitPlannedAt?: number;
  visits: Visit[];
  noShow: boolean;
  interpreter: boolean;
  marketingConsent: boolean;
  note?: string;
  manual?: boolean;
}

// ---------- 유치 채널 ----------
export type ChannelKind = 'agency' | 'platform' | 'influencer' | 'paid' | 'organic' | 'referral';
export interface AcqChannel {
  id: string;
  name: string;
  kind: ChannelKind;
  /** percent: 결제액의 % / perVisit: 내원 1건당 고정 금액 / none: 수수료 없음 */
  feeType: 'percent' | 'perVisit' | 'none';
  feeRate: number;
  /** 월 고정비 (광고비, 인플루언서 비용, 콘텐츠 제작비) */
  monthlyCost: number;
  /** 이 채널 환자에게 주는 평균 할인율 (%) */
  discountRate: number;
  /** 재방문 매출에도 수수료가 붙는지 (계약 조건) */
  feeOnRevisit: boolean;
  active: boolean;
  note: string;
}
export interface TrackLink { id: string; code: string; channelId: string; name: string; landingUrl: string; createdAt: number; clicks: number }
export interface Segment { id: string; name: string; emoji: string; desc: string; conditions: Condition[]; createdAt: number; updatedAt: number }
export interface ImportLog { id: string; at: number; file: string; rows: number; matched: number; amount: number; who: string }

// ---------- 지표 / 실험 ----------
export type MetricType = 'conversion' | 'count' | 'value' | 'retention' | 'funnel';
export interface Metric {
  id: string; name: string; type: MetricType; event: string; desc: string;
  filters: Condition[]; steps?: string[]; days?: number; prop?: string; createdAt: number;
  sim: { base: number; sd?: number };
}
export type ExpStatus = 'draft' | 'running' | 'paused' | 'completed';
export interface Variant { key: string; name: string; weight: number; url?: string; desc?: string }
export interface HistoryItem { at: number; who: string; action: string }
export interface Experiment {
  id: string; num: number; key: string; name: string; hypothesis: string; type: 'ab' | 'url' | 'mab';
  status: ExpStatus; variants: Variant[]; traffic: number; targeting: Condition[]; metricIds: string[];
  primaryMetricId: string; startAt?: number; endAt?: number; createdAt: number;
  owner: string; winner?: string; tags: string[]; sim: { lifts: number[]; dailyUsers: number; seed: number };
  history: HistoryItem[]; place: 'landing' | 'consult' | 'message';
}

// ---------- 메시지 ----------
export type Channel = 'auto' | 'whatsapp' | 'line' | 'wechat' | 'kakao_alimtalk' | 'sms' | 'email' | 'webhook';
export type CampaignStatus = 'draft' | 'scheduled' | 'running' | 'paused' | 'completed';
export type Lang = 'ja' | 'zh' | 'zh-TW' | 'en' | 'th' | 'vi' | 'ko';
export interface MessageContent {
  key: string; weight: number; title: string; body: string; lang?: Lang; imageUrl?: string; link?: string;
  buttons?: { text: string; action: string }[]; templateCode?: string; isAd?: boolean; webhookUrl?: string; payload?: string;
}
export interface Audience { type: 'all' | 'cohort' | 'conditions'; cohortId?: string; conditions?: Condition[]; excludeCohortId?: string }
export interface Delivery {
  type: 'now' | 'once' | 'repeat' | 'event' | 'api';
  sendAt?: string;
  repeat?: { everyWeeks: number; days: number[]; time: string; until?: string };
  trigger?: { event: string; filters: Condition[]; delayMin: number; cancelEvent?: string };
}
export interface Campaign {
  id: string; name: string; channel: Channel; status: CampaignStatus; audience: Audience; delivery: Delivery;
  abMode: 'none' | 'ab' | 'mab'; variants: MessageContent[];
  rules: {
    dedupeDays: number; useGlobalFatigue: boolean; rateLimit: number; quietHours: boolean; quietStart: string; quietEnd: string;
    localTime: boolean; tags: string[];
  };
  goal: { event: string; hours: number };
  createdAt: number; updatedAt: number; owner: string;
  sim: { audience: number; seed: number; ctr: number; cvr: number };
}

export type JourneyNodeKind = 'trigger' | 'wait' | 'condition' | 'split' | 'message' | 'webhook' | 'goal' | 'exit';
export interface JourneyNodeData {
  kind: JourneyNodeKind; title: string;
  channel?: Channel; message?: string; event?: string; cohortId?: string;
  waitValue?: number; waitUnit?: 'minutes' | 'hours' | 'days';
  condEvent?: string; condWithin?: number; splits?: number[];
  url?: string; stats?: { entered: number; passed: number; converted?: number };
  [key: string]: unknown;
}
export interface Journey {
  id: string; name: string; desc: string; status: 'draft' | 'running' | 'paused' | 'completed';
  reentry: { enabled: boolean; days: number }; goal: string;
  nodes: { id: string; type: string; position: { x: number; y: number }; data: JourneyNodeData }[];
  edges: { id: string; source: string; target: string; sourceHandle?: string | null; label?: string }[];
  createdAt: number; updatedAt: number;
}

// ---------- 설정 ----------
export interface AlimtalkTemplate { id: string; code: string; name: string; body: string; status: 'approved' | 'reviewing' | 'rejected'; buttons: string[] }
export interface ConnectedContent { id: string; name: string; url: string; method: 'GET' | 'POST'; ttl: number; sample: string }
export interface Settings {
  clinicName: string;
  interpreterCost: number;
  fatigue: { enabled: boolean; maxPerDay: number; maxPerWeek: number; channels: Record<string, number> };
  quiet: { enabled: boolean; start: string; end: string; localTime: boolean };
  rateLimit: number;
  sender: { whatsapp: string; line: string; wechat: string; kakaoChannel: string; smsNumber: string; email: string };
  privacy: { categoryOnly: boolean; crossBorderNotice: boolean; retentionMonths: number; consentRequired: boolean };
  integrations: Record<string, boolean>;
  aiProvider: 'auto' | 'local';
}
