// 데모 병원 '넛지 데모의원'의 외국인 환자 데이터 생성기 (최근 12개월)
// 실제 서비스에서는 추적 링크·예약 코드·상담 인박스·결제 엑셀이 이 자리를 채워요.
import { DAY, HOUR, clamp, gauss, mulberry32, pick, startOfDay, weighted, type Rng } from '../lib/util';
import { CATEGORIES, countryDef } from './catalog';
import type { Messenger, Patient, Visit } from './types';
import { seedLinks } from './seed';

/** 12개월 분석 창의 첫 달이 비어 보이지 않도록 문의는 약 14개월 전부터 만들어요 */
export const RANGE_DAYS = 430;

interface ChannelSim {
  id: string; share: number; countries: [string, number][];
  consult: number; booking: number; noShow: number; amountMul: number; interpreter: number; revisit: number;
}
/** 채널별 행동 특성 — 데모 시나리오가 드러나도록 설계했어요 */
const SIM: ChannelSim[] = [
  { id: 'ag-cn', share: 20, countries: [['중국', 1]], consult: 0.88, booking: 0.66, noShow: 0.03, amountMul: 1.05, interpreter: 0.95, revisit: 0.07 },
  { id: 'ag-jp', share: 9, countries: [['일본', 1]], consult: 0.85, booking: 0.6, noShow: 0.03, amountMul: 1.0, interpreter: 0.9, revisit: 0.2 },
  { id: 'ag-sea', share: 8, countries: [['태국', 0.4], ['베트남', 0.35], ['싱가포르', 0.25]], consult: 0.82, booking: 0.55, noShow: 0.05, amountMul: 0.95, interpreter: 0.7, revisit: 0.1 },
  { id: 'pf', share: 17, countries: [['일본', 0.45], ['대만', 0.2], ['중국', 0.2], ['미국', 0.15]], consult: 0.7, booking: 0.5, noShow: 0.06, amountMul: 0.85, interpreter: 0.5, revisit: 0.14 },
  { id: 'inf-jp', share: 8, countries: [['일본', 1]], consult: 0.75, booking: 0.32, noShow: 0.08, amountMul: 0.9, interpreter: 0.8, revisit: 0.18 },
  { id: 'inf-cn', share: 6, countries: [['중국', 1]], consult: 0.58, booking: 0.2, noShow: 0.1, amountMul: 0.85, interpreter: 0.9, revisit: 0.05 },
  { id: 'meta-jp', share: 10, countries: [['일본', 0.85], ['대만', 0.15]], consult: 0.72, booking: 0.46, noShow: 0.05, amountMul: 1.0, interpreter: 0.75, revisit: 0.22 },
  { id: 'google-en', share: 6, countries: [['미국', 0.55], ['싱가포르', 0.25], ['홍콩', 0.2]], consult: 0.7, booking: 0.42, noShow: 0.05, amountMul: 1.15, interpreter: 0.1, revisit: 0.12 },
  { id: 'seo', share: 7, countries: [['미국', 0.25], ['일본', 0.25], ['대만', 0.2], ['홍콩', 0.15], ['중국', 0.15]], consult: 0.66, booking: 0.42, noShow: 0.05, amountMul: 1.0, interpreter: 0.4, revisit: 0.16 },
  { id: 'ref', share: 5, countries: [['일본', 0.4], ['대만', 0.2], ['중국', 0.2], ['미국', 0.2]], consult: 0.92, booking: 0.72, noShow: 0.02, amountMul: 1.05, interpreter: 0.5, revisit: 0.28 },
];

const NAMES: Record<string, { family: string[]; given: string[]; westernOrder?: boolean }> = {
  중국: { family: ['Wang', 'Li', 'Zhang', 'Liu', 'Chen', 'Yang', 'Zhao', 'Huang', 'Zhou', 'Wu'], given: ['Fang', 'Na', 'Min', 'Jing', 'Yan', 'Xin', 'Yu', 'Ting', 'Hui', 'Lei'] },
  일본: { family: ['Sato', 'Suzuki', 'Takahashi', 'Tanaka', 'Watanabe', 'Ito', 'Yamamoto', 'Nakamura', 'Kobayashi', 'Kato'], given: ['Yui', 'Hana', 'Aoi', 'Mio', 'Rin', 'Saki', 'Yuka', 'Mei', 'Nana', 'Emi'] },
  대만: { family: ['Chen', 'Lin', 'Huang', 'Chang', 'Lee', 'Wang', 'Wu', 'Tsai'], given: ['Yi-ting', 'Hsin-yi', 'Ya-ting', 'Pei-shan', 'Shu-fen', 'Chia-hui', 'Wan-ting', 'Yu-chen'] },
  미국: { family: ['Johnson', 'Smith', 'Williams', 'Brown', 'Garcia', 'Miller', 'Davis', 'Martinez', 'Lee', 'Kim'], given: ['Emily', 'Olivia', 'Sophia', 'Ava', 'Mia', 'Chloe', 'Grace', 'Hannah', 'Jessica', 'Sarah'], westernOrder: true },
  태국: { family: ['Srisuk', 'Chaiyaporn', 'Wongsa', 'Kittisak', 'Boonmee', 'Rattana'], given: ['Ploy', 'Nok', 'Fah', 'Mint', 'Praew', 'Kanya'], westernOrder: true },
  베트남: { family: ['Nguyen', 'Tran', 'Le', 'Pham', 'Hoang', 'Vu'], given: ['Linh', 'Trang', 'Thao', 'Huong', 'Mai', 'Anh'] },
  싱가포르: { family: ['Tan', 'Lim', 'Lee', 'Ng', 'Ong', 'Wong'], given: ['Wei Ling', 'Hui Min', 'Jia Hui', 'Shu Ting', 'Rachel', 'Natalie'] },
  홍콩: { family: ['Chan', 'Wong', 'Leung', 'Cheung', 'Lau', 'Ho'], given: ['Ka Yan', 'Wing Yee', 'Hoi Ying', 'Tsz Ching', 'Cheryl', 'Vivian'] },
};
const CATEGORY_PREF: Record<string, number[]> = {
  // 레이저, 리프팅, 스킨부스터, 보톡스·필러, 여드름·흉터
  일본: [20, 25, 35, 12, 8], 대만: [22, 25, 30, 15, 8], 중국: [20, 35, 15, 25, 5], default: [22, 26, 20, 18, 14],
};
const PRICE: [number, number][] = [[300_000, 1_200_000], [800_000, 3_500_000], [500_000, 2_000_000], [300_000, 1_500_000], [400_000, 1_800_000]];

function priceOf(r: Rng, cat: number, mul: number) {
  const [a, b] = PRICE[cat];
  return Math.round(((a + Math.pow(r(), 1.6) * (b - a)) * mul) / 10_000) * 10_000;
}
function nameOf(r: Rng, country: string) {
  const n = NAMES[country] ?? NAMES['미국'];
  const f = pick(r, n.family), g = pick(r, n.given);
  return n.westernOrder ? `${g} ${f}` : `${f} ${g}`;
}

export interface PatientDataset { patients: Patient[]; now: number; today: number; start: number }

export function generatePatients(seed = 20261127): PatientDataset {
  const r = mulberry32(seed);
  const now = Date.now();
  const today = startOfDay(now);
  const start = today - (RANGE_DAYS - 1) * DAY;
  const vatEnd = new Date('2026-01-01T00:00:00+09:00').getTime();
  const codesOf = (ch: string) => seedLinks.filter((l) => l.channelId === ch).map((l) => l.code);
  const patients: Patient[] = [];
  let seq = 0;
  for (let d = 0; d < RANGE_DAYS; d++) {
    const day = start + d * DAY;
    // 부가세 환급 특례 종료(2025.12.31) 이후 문의가 줄었다가 천천히 회복되는 흐름
    const months = (day - vatEnd) / (30.4 * DAY);
    const policy = day < vatEnd ? 1 : 0.7 + 0.12 * clamp(months / 10, 0, 1);
    const dow = new Date(day).getDay();
    const lambda = 10.5 * policy * (1 + 0.08 * Math.sin((d / 365) * Math.PI * 2)) * (dow === 0 || dow === 6 ? 1.15 : 1);
    const n = Math.max(0, Math.round(lambda + gauss(r) * Math.sqrt(lambda)));
    for (let k = 0; k < n; k++) {
      const ch = weighted(r, SIM.map((s) => [s, s.share] as [ChannelSim, number]));
      const country = weighted(r, ch.countries);
      const cd = countryDef(country)!;
      const messenger: Messenger = r() < 0.06 ? 'kakao' : cd.messenger;
      const catIdx = weighted(r, (CATEGORY_PREF[country] ?? CATEGORY_PREF.default).map((w, i) => [i, w] as [number, number]));
      const inquiryAt = day + Math.floor(r() * 24) * HOUR + Math.floor(r() * HOUR);
      if (inquiryAt > now) continue;
      const codes = codesOf(ch.id);
      const p: Patient = {
        id: `P-${String(240001 + seq++)}`,
        name: nameOf(r, country),
        gender: r() < 0.86 ? '여성' : '남성',
        ageGroup: weighted(r, [['20대', 34], ['30대', 38], ['40대', 19], ['50대 이상', 9]] as const),
        country, language: cd.language, messenger,
        channelId: ch.id,
        linkCode: ch.id === 'ref' ? `REF-${Math.floor(r() * 9000 + 1000)}` : pick(r, codes.length ? codes : ['DIRECT']),
        category: CATEGORIES[catIdx],
        inquiryAt, visits: [], noShow: false,
        interpreter: r() < ch.interpreter,
        marketingConsent: r() < 0.72,
      };
      // 상담 → 예약 → 내원 → 결제
      if (r() < ch.consult) {
        const consultAt = inquiryAt + (0.05 + r() * 2) * DAY;
        if (consultAt <= now) {
          p.consultAt = consultAt;
          if (r() < ch.booking) {
            const bookingAt = consultAt + (0.3 + Math.pow(r(), 2) * 12) * DAY;
            if (bookingAt <= now) {
              p.bookingAt = bookingAt;
              p.visitPlannedAt = startOfDay(bookingAt + (4 + Math.pow(r(), 1.3) * 40) * DAY) + (10 + Math.floor(r() * 8)) * HOUR;
              if (p.visitPlannedAt <= now) {
                if (r() < ch.noShow) p.noShow = true;
                else {
                  const first: Visit = { at: p.visitPlannedAt, amount: priceOf(r, catIdx, ch.amountMul), category: p.category, revisit: false };
                  p.visits.push(first);
                  // 재방문: 나라·채널마다 다르게 (방한 주기)
                  const countryMul = country === '일본' || country === '대만' ? 1.3 : country === '중국' ? 0.8 : 1;
                  let t = first.at + (35 + r() * 120) * DAY;
                  while (t <= now && r() < ch.revisit * countryMul * 1.6) {
                    const ci = r() < 0.65 ? catIdx : Math.floor(r() * CATEGORIES.length);
                    p.visits.push({ at: startOfDay(t) + (10 + Math.floor(r() * 8)) * HOUR, amount: Math.round(priceOf(r, ci, 0.75) / 10_000) * 10_000, category: CATEGORIES[ci], revisit: true });
                    t += (60 + r() * 150) * DAY;
                  }
                }
              }
            }
          }
        }
      }
      patients.push(p);
    }
  }
  return { patients, now, today, start };
}

let cached: PatientDataset | null = null;
export function getPatientData() {
  if (!cached) cached = generatePatients();
  return cached;
}
