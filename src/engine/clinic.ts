// 외국인 환자 유치 성과 엔진 — 채널별 기여이익 · 퍼널 · 재방문 · 대상 계산
import { getPatientData } from '../data/patients';
import { useStore } from '../store/store';
import { CHANNELS, STAGE_LABEL } from '../data/catalog';
import type { AcqChannel, Audience, Channel, Condition, Patient, Stage } from '../data/types';
import { DAY, hashString, median, pct, startOfDay, won } from '../lib/util';
import { matchAll } from './match';

// ---------- 환자 뷰 (파생 속성 포함) ----------
export interface PV extends Patient {
  stage: Stage; stageLabel: string; visitCount: number; firstVisitAt?: number; lastVisitAt?: number;
  daysSinceLastVisit: number | null; totalPaid: number; channelName: string; patientId: string; upcoming: boolean;
}
let cacheKey: unknown[] = [];
let cacheVal: PV[] = [];
export function patients(): PV[] {
  const s = useStore.getState();
  const key = [s.extraPatients, s.patientOverrides, s.channels];
  if (cacheVal.length && key.every((k, i) => k === cacheKey[i])) return cacheVal;
  const { now } = getPatientData();
  const names = new Map(s.channels.map((c) => [c.id, c.name]));
  cacheVal = [...getPatientData().patients, ...s.extraPatients].map((p0) => {
    const o = s.patientOverrides[p0.id];
    const p: Patient = o ? { ...p0, ...o } : p0;
    const paid = p.visits.filter((v) => v.amount > 0);
    const stage: Stage = paid.length ? 'payment' : p.visits.length ? 'visit' : p.bookingAt ? 'booking' : p.consultAt ? 'consult' : 'inquiry';
    const last = p.visits.length ? p.visits[p.visits.length - 1].at : undefined;
    return {
      ...p, stage, stageLabel: STAGE_LABEL[stage], visitCount: p.visits.length, firstVisitAt: p.visits[0]?.at, lastVisitAt: last,
      daysSinceLastVisit: last ? Math.floor((now - last) / DAY) : null, totalPaid: p.visits.reduce((a, v) => a + v.amount, 0),
      channelName: names.get(p.channelId) ?? p.channelId, patientId: p.id,
      upcoming: !!p.visitPlannedAt && p.visitPlannedAt > now && !p.visits.length && !p.noShow,
    };
  });
  cacheKey = key;
  return cacheVal;
}
export const dataNow = () => getPatientData().now;
const ctx = (p: PV) => p as unknown as Record<string, unknown>;

// ---------- 기간 ----------
export interface Range { from: number; to: number; label: string }
export function rangeOf(preset: '30d' | '90d' | '180d' | '12m'): Range {
  const now = dataNow();
  const days = { '30d': 30, '90d': 90, '180d': 180, '12m': 365 }[preset];
  return { from: startOfDay(now) - (days - 1) * DAY, to: now, label: { '30d': '최근 30일', '90d': '최근 90일', '180d': '최근 6개월', '12m': '최근 12개월' }[preset] };
}
export function previousOf(r: Range): Range { const len = r.to - r.from; return { from: r.from - len, to: r.from, label: '이전 기간' }; }
const inR = (t: number | undefined, r: Range) => t !== undefined && t >= r.from && t <= r.to;

// ---------- 채널별 성과 ----------
export interface ChStat {
  ch: AcqChannel; inquiries: number; consults: number; bookings: number; newPatients: number; revisits: number; noShows: number;
  cohortVisitRate: number; revenue: number; listRevenue: number; discount: number; fee: number; fixed: number; interp: number;
  cost: number; contribution: number; perPatient: number; cac: number; roi: number;
}
export interface Filter { country?: string; category?: string }
const feeOf = (ch: AcqChannel, net: number) => (ch.feeType === 'percent' ? (net * ch.feeRate) / 100 : ch.feeType === 'perVisit' ? ch.feeRate : 0);

export function channelStats(r: Range, f: Filter = {}): { rows: ChStat[]; total: ChStat } {
  const { channels, settings } = useStore.getState();
  const acc = new Map<string, ChStat & { allInq: number; cohort: number; cohortVisited: number }>();
  channels.forEach((ch) => acc.set(ch.id, { ch, inquiries: 0, consults: 0, bookings: 0, newPatients: 0, revisits: 0, noShows: 0, cohortVisitRate: 0, revenue: 0, listRevenue: 0, discount: 0, fee: 0, fixed: 0, interp: 0, cost: 0, contribution: 0, perPatient: 0, cac: 0, roi: 0, allInq: 0, cohort: 0, cohortVisited: 0 }));
  for (const p of patients()) {
    const a = acc.get(p.channelId);
    if (!a) continue;
    if (inR(p.inquiryAt, r)) a.allInq++;
    if (f.country && p.country !== f.country) continue;
    if (f.category && p.category !== f.category) continue;
    if (inR(p.inquiryAt, r)) { a.inquiries++; a.cohort++; if (p.visits.length) a.cohortVisited++; }
    if (inR(p.consultAt, r)) a.consults++;
    if (inR(p.bookingAt, r)) a.bookings++;
    if (p.noShow && inR(p.visitPlannedAt, r)) a.noShows++;
    for (const v of p.visits) {
      if (!inR(v.at, r)) continue;
      const d = a.ch.discountRate / 100;
      const net = v.amount * (1 - d);
      a.listRevenue += v.amount; a.discount += v.amount * d; a.revenue += net;
      if (v.revisit) { a.revisits++; if (a.ch.feeOnRevisit) a.fee += feeOf(a.ch, net); }
      else { a.newPatients++; a.fee += feeOf(a.ch, net); }
      if (p.interpreter) a.interp += settings.interpreterCost;
    }
  }
  const months = (r.to - r.from) / (30.4 * DAY);
  const rows = [...acc.values()].map((a) => {
    const alloc = f.country || f.category ? (a.allInq ? a.inquiries / a.allInq : 0) : 1;
    a.fixed = a.ch.monthlyCost * months * alloc;
    a.cost = a.fee + a.fixed + a.interp;
    a.contribution = a.revenue - a.cost;
    a.perPatient = a.newPatients ? a.contribution / a.newPatients : 0;
    a.cac = a.newPatients ? (a.cost + a.discount) / a.newPatients : 0;
    a.roi = a.cost ? a.contribution / a.cost : Infinity;
    a.cohortVisitRate = a.cohort ? a.cohortVisited / a.cohort : 0;
    return a as ChStat;
  });
  const t: ChStat = rows.reduce((s, x) => {
    (['inquiries', 'consults', 'bookings', 'newPatients', 'revisits', 'noShows', 'revenue', 'listRevenue', 'discount', 'fee', 'fixed', 'interp', 'cost', 'contribution'] as const).forEach((k) => (s[k] += x[k]));
    return s;
  }, { ch: { id: 'total', name: '전체', kind: 'organic', feeType: 'none', feeRate: 0, monthlyCost: 0, discountRate: 0, feeOnRevisit: false, active: true, note: '' }, inquiries: 0, consults: 0, bookings: 0, newPatients: 0, revisits: 0, noShows: 0, cohortVisitRate: 0, revenue: 0, listRevenue: 0, discount: 0, fee: 0, fixed: 0, interp: 0, cost: 0, contribution: 0, perPatient: 0, cac: 0, roi: 0 } as ChStat);
  const cohort = rows.reduce((s, x) => s + x.inquiries, 0);
  t.cohortVisitRate = cohort ? rows.reduce((s, x) => s + x.cohortVisitRate * x.inquiries, 0) / cohort : 0;
  t.perPatient = t.newPatients ? t.contribution / t.newPatients : 0;
  t.cac = t.newPatients ? (t.cost + t.discount) / t.newPatients : 0;
  t.roi = t.cost ? t.contribution / t.cost : Infinity;
  return { rows, total: t };
}

/** 월별 추이 (최근 n개월, 달력 기준) */
export function monthly(n = 12, channelId?: string, f: Filter = {}) {
  const now = dataNow();
  const out: { label: string; from: number; inquiries: number; newPatients: number; revisits: number; revenue: number; cost: number; contribution: number }[] = [];
  const d = new Date(now); d.setDate(1); d.setHours(0, 0, 0, 0);
  for (let i = n - 1; i >= 0; i--) {
    const a = new Date(d); a.setMonth(d.getMonth() - i);
    const b = new Date(a); b.setMonth(a.getMonth() + 1);
    const s = channelStats({ from: a.getTime(), to: Math.min(now, b.getTime() - 1), label: '' }, f);
    const x = channelId ? s.rows.find((r) => r.ch.id === channelId)! : s.total;
    out.push({ label: `${String(a.getFullYear()).slice(2)}.${a.getMonth() + 1}`, from: a.getTime(), inquiries: x.inquiries, newPatients: x.newPatients, revisits: x.revisits, revenue: x.revenue, cost: x.cost, contribution: x.contribution });
  }
  return out;
}

// ---------- 퍼널 ----------
export interface FunnelStep { event: string; users: number; fromStart: number; fromPrev: number; drop: number; medianSec: number }
export function funnel(r: Range, groupBy?: string, f: Filter = {}): { name: string; steps: FunnelStep[] }[] {
  const groups = new Map<string, { c: number[]; t: number[][] }>();
  for (const p of patients()) {
    if (!inR(p.inquiryAt, r)) continue;
    if (f.country && p.country !== f.country) continue;
    if (f.category && p.category !== f.category) continue;
    const key = groupBy ? String(ctx(p)[groupBy]) : '전체';
    let g = groups.get(key);
    if (!g) { g = { c: [0, 0, 0, 0, 0], t: [[], [], [], [], []] }; groups.set(key, g); }
    const ts = [p.inquiryAt, p.consultAt, p.bookingAt, p.visits[0]?.at, p.visits.find((v) => v.amount > 0)?.at];
    for (let k = 0; k < 5; k++) {
      if (ts[k] === undefined) break;
      g.c[k]++;
      if (k > 0 && ts[k - 1] !== undefined) g.t[k].push(Math.max(0, ((ts[k] as number) - (ts[k - 1] as number)) / 1000));
    }
  }
  const ev = ['inquiry', 'consult', 'booking', 'visit', 'payment'];
  return [...groups.entries()].map(([name, g]) => ({
    name,
    steps: ev.map((event, k) => ({ event, users: g.c[k], fromStart: g.c[0] ? g.c[k] / g.c[0] : 0, fromPrev: k === 0 ? 1 : g.c[k - 1] ? g.c[k] / g.c[k - 1] : 0, drop: k ? g.c[k - 1] - g.c[k] : 0, medianSec: k ? median(g.t[k]) : NaN })),
  })).sort((a, b) => b.steps[0].users - a.steps[0].users);
}

// ---------- 재방문 ----------
export const REVISIT_WINDOWS = [30, 90, 180, 365];
export function revisitCohorts() {
  const now = dataNow();
  const rows = new Map<number, { size: number; hits: number[] }>();
  for (const p of patients()) {
    if (!p.firstVisitAt) continue;
    const m = new Date(p.firstVisitAt); m.setDate(1); m.setHours(0, 0, 0, 0);
    const k = m.getTime();
    let row = rows.get(k);
    if (!row) { row = { size: 0, hits: REVISIT_WINDOWS.map(() => 0) }; rows.set(k, row); }
    row.size++;
    const second = p.visits[1]?.at;
    REVISIT_WINDOWS.forEach((w, i) => { if (second && second - p.firstVisitAt! <= w * DAY) row!.hits[i]++; });
  }
  return [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([month, r]) => ({
    month, size: r.size,
    values: REVISIT_WINDOWS.map((w, i) => (month + 31 * DAY + w * DAY <= now ? r.hits[i] / r.size : null)),
  }));
}
/** 누적 재방문 곡선 — 180일을 모두 지켜본 같은 환자 집단만 써서 곡선이 줄어들지 않게 해요 */
export const CURVE_DAYS = Array.from({ length: 13 }, (_, i) => i * 15);
export function revisitCurves(groupBy = 'country') {
  const now = dataNow();
  const horizon = CURVE_DAYS[CURVE_DAYS.length - 1];
  const g = new Map<string, { n: number; h: number[] }>();
  for (const p of patients()) {
    if (!p.firstVisitAt || p.firstVisitAt + horizon * DAY > now) continue;
    const key = String(ctx(p)[groupBy]);
    let x = g.get(key);
    if (!x) { x = { n: 0, h: CURVE_DAYS.map(() => 0) }; g.set(key, x); }
    x.n++;
    const second = p.visits[1]?.at;
    CURVE_DAYS.forEach((d, i) => { if (second && second - p.firstVisitAt! <= d * DAY) x!.h[i]++; });
  }
  return { days: CURVE_DAYS, curves: [...g.entries()].map(([name, x]) => ({ name, size: x.n, values: x.h.map((h) => (x.n ? h / x.n : 0)) })).sort((a, b) => b.size - a.size) };
}
export function revisitTargets(min = 90, max = 180) {
  return patients().filter((p) => p.daysSinceLastVisit !== null && p.daysSinceLastVisit >= min && p.daysSinceLastVisit <= max && !p.upcoming && p.marketingConsent);
}

// ---------- 대상 (환자 그룹 · 캠페인) ----------
export const segmentMembers = (conds: Condition[]) => patients().filter((p) => matchAll(ctx(p), conds));
export function reachableBy(channel: Channel, p: PV) {
  const m = CHANNELS[channel].messenger;
  if (channel === 'email') return hashString(p.id) % 10 < 6;
  if (!m || m === 'any') return true;
  return p.messenger === m;
}
export function audienceSize(a: Audience, channel: Channel) {
  const { segments } = useStore.getState();
  let list = patients();
  if (a.type === 'cohort') { const sg = segments.find((s) => s.id === a.cohortId); list = sg ? segmentMembers(sg.conditions) : []; }
  if (a.type === 'conditions') list = list.filter((p) => matchAll(ctx(p), a.conditions ?? []));
  if (a.excludeCohortId) { const ex = segments.find((s) => s.id === a.excludeCohortId); if (ex) { const ids = new Set(segmentMembers(ex.conditions).map((p) => p.id)); list = list.filter((p) => !ids.has(p.id)); } }
  const needsConsent = channel !== 'kakao_alimtalk' && channel !== 'webhook';
  const reachable = list.filter((p) => reachableBy(channel, p) && (!needsConsent || p.marketingConsent));
  return { total: list.length, reachable: reachable.length };
}

// ---------- 추적 링크 ----------
export function linkStats() {
  const { links } = useStore.getState();
  return links.map((l) => {
    const ps = patients().filter((p) => (l.code === 'REF' ? p.linkCode.startsWith('REF-') : p.linkCode === l.code));
    const inquiries = ps.length;
    return {
      link: l, inquiries,
      bookings: ps.filter((p) => p.bookingAt).length,
      patients: ps.filter((p) => p.visits.length).length,
      revenue: ps.reduce((s, p) => s + p.totalPaid, 0),
      clicks: l.clicks || Math.round(inquiries * (9 + (hashString(l.code) % 12))),
    };
  });
}

// ---------- 다가오는 내원 ----------
export function upcomingVisits(days = 7) {
  const now = dataNow();
  return patients().filter((p) => p.upcoming && p.visitPlannedAt! <= now + days * DAY).sort((a, b) => a.visitPlannedAt! - b.visitPlannedAt!);
}

// ---------- 자동 인사이트 (홈 · AI 공통) ----------
export interface InsightItem { tone: 'red' | 'green' | 'blue' | 'orange'; title: string; body: string; to: string; action: string }
export function insights(): InsightItem[] {
  const r = rangeOf('90d');
  const { rows, total } = channelStats(r);
  const valid = rows.filter((x) => x.newPatients >= 5);
  const out: InsightItem[] = [];
  if (valid.length) {
    const worst = valid.reduce((a, b) => (b.perPatient < a.perPatient ? b : a));
    const best = valid.reduce((a, b) => (b.perPatient > a.perPatient ? b : a));
    out.push({ tone: 'red', title: `줄일 후보: ${worst.ch.name}`, body: `새 환자 1명당 기여이익이 ${won(worst.perPatient)}로 가장 낮아요. 전체 평균은 ${won(total.perPatient)}예요.`, to: `/channels/${worst.ch.id}`, action: '채널 보기' });
    out.push({ tone: 'green', title: `늘릴 후보: ${best.ch.name}`, body: `새 환자 1명당 ${won(best.perPatient)}를 남겨요. 예산을 옮기면 같은 비용으로 더 많이 남길 수 있어요.`, to: `/channels/${best.ch.id}`, action: '채널 보기' });
  }
  // 에이전시 환자의 결제액 중 수수료·할인·통역으로 나가는 비율 vs 다른 채널 (고정비 포함)
  const leak = (xs: ChStat[]) => { const list = xs.reduce((s, x) => s + x.listRevenue, 0); return list ? xs.reduce((s, x) => s + x.fee + x.discount + x.interp + x.fixed, 0) / list : 0; };
  const agencies = rows.filter((x) => x.ch.kind === 'agency'), others = rows.filter((x) => x.ch.kind !== 'agency');
  const agRev = agencies.reduce((s, x) => s + x.revenue, 0);
  if (total.revenue > 0 && agRev > 0) out.push({ tone: 'orange', title: `에이전시 비중 ${pct(agRev / total.revenue, 0)}`, body: `에이전시 환자는 정가의 ${pct(leak(agencies), 0)}가 수수료·할인·통역으로 나가요. 다른 채널은 광고비까지 합쳐도 ${pct(leak(others), 0)}예요.`, to: '/channels', action: '비용 구조 보기' });
  const lowConv = rows.filter((x) => x.inquiries >= 20).reduce<ChStat | null>((a, b) => (!a || b.cohortVisitRate < a.cohortVisitRate ? b : a), null);
  if (lowConv) out.push({ tone: 'orange', title: `문의는 많은데 안 오는 채널: ${lowConv.ch.name}`, body: `문의 ${lowConv.inquiries}건 중 ${pct(lowConv.cohortVisitRate, 0)}만 내원했어요. 상담 응답 속도나 첫 응답 내용을 실험해보세요.`, to: '/funnel', action: '퍼널 보기' });
  const revRevenue = patients().reduce((s, p) => s + p.visits.filter((v) => v.revisit && inR(v.at, r)).reduce((a, v) => a + v.amount, 0), 0);
  const targets = revisitTargets().length;
  out.push({ tone: 'blue', title: `재방문 대상 ${targets}명`, body: `최근 90일 재방문 매출은 ${won(revRevenue)}예요. 재방문은 대부분 수수료가 없어서 그대로 이익이 돼요. 마지막 내원 후 90~180일 된 환자에게 메시지를 보내보세요.`, to: '/revisit', action: '재방문 분석' });
  return out;
}
