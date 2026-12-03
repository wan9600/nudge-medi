// A/B 테스트 결과 엔진 — 노출/전환 데이터를 집계해 빈도주의·베이지안 통계를 계산해요.
// 데모에서는 실험별 시드로 노출 데이터를 재현해요.
import type { Experiment, Metric } from '../data/types';
import { DAY, HOUR, gauss, hashString, mulberry32, startOfDay } from '../lib/util';
import { meanTest, probBestBeta, probBestNormal, proportionTest } from '../lib/stats';

export interface VariantResult {
  key: string; name: string; users: number; conversions: number; rate: number; mean: number; sd: number;
  lift: number; ci: [number, number]; pValue: number; probBest: number; significant: boolean; isControl: boolean;
}
export interface DailyPoint { date: number; byVariant: Record<string, { users: number; conv: number; rate: number; probBest: number; pValue: number; alloc: number }> }
export interface ExpResult { metric: Metric; variants: VariantResult[]; daily: DailyPoint[]; days: number; updatedAt: number; winner?: string; isMean: boolean }

const isMeanMetric = (m: Metric) => m.type === 'count' || m.type === 'value';

export function experimentDays(exp: Experiment) {
  if (!exp.startAt) return 0;
  const end = exp.endAt ?? Date.now();
  return Math.max(1, Math.ceil((startOfDay(end) - startOfDay(exp.startAt)) / DAY) + 1);
}

export function computeResults(exp: Experiment, metric: Metric): ExpResult {
  const days = experimentDays(exp);
  const r = mulberry32(exp.sim.seed + hashString(metric.id));
  const isPrimary = metric.id === exp.primaryMetricId;
  const nV = exp.variants.length;
  const lifts = exp.variants.map((_, i) => {
    const base = exp.sim.lifts[i] ?? 0;
    return isPrimary ? base : base * (0.4 + r() * 0.5) + (i ? gauss(r) * 0.01 : 0);
  });
  const base = metric.sim.base;
  const sdBase = metric.sim.sd ?? base * 1.6;
  let alloc = exp.variants.map((v) => v.weight / 100);
  const cum = exp.variants.map(() => ({ users: 0, conv: 0, sum: 0, sumsq: 0 }));
  const daily: DailyPoint[] = [];
  const startDay = exp.startAt ? startOfDay(exp.startAt) : startOfDay(Date.now());
  for (let d = 0; d < days; d++) {
    const dayUsers = Math.round(exp.sim.dailyUsers * (exp.traffic / 100) * (0.85 + r() * 0.3) * (d === days - 1 && !exp.endAt ? new Date().getHours() / 24 + 0.05 : 1));
    exp.variants.forEach((_, i) => {
      const n = Math.round(dayUsers * alloc[i]);
      const p = Math.max(0.0005, base * (1 + lifts[i]));
      if (isMeanMetric(metric)) {
        const mu = base * (1 + lifts[i]);
        const sd = sdBase;
        const m = mu + (gauss(r) * sd) / Math.sqrt(Math.max(1, n));
        cum[i].users += n; cum[i].sum += m * n; cum[i].sumsq += (sd * sd + m * m) * n;
        cum[i].conv += Math.round(n * Math.min(0.95, p > 1 ? 0.3 : p));
      } else {
        const c = Math.max(0, Math.round(n * p + gauss(r) * Math.sqrt(n * p * (1 - Math.min(p, 0.99)))));
        cum[i].users += n; cum[i].conv += Math.min(c, n);
      }
    });
    // 일별 누적 통계
    const pb = isMeanMetric(metric)
      ? probBestNormal(cum.map((c) => { const mean = c.users ? c.sum / c.users : 0; const v = c.users ? c.sumsq / c.users - mean * mean : 0; return { mean, se: Math.sqrt(Math.max(v, 1e-9) / Math.max(1, c.users)) }; }), 600, d + 3)
      : probBestBeta(cum.map((c) => ({ n: c.users, c: c.conv })), 600, d + 3);
    const point: DailyPoint = { date: startDay + d * DAY, byVariant: {} };
    exp.variants.forEach((v, i) => {
      const c0 = cum[0], ci = cum[i];
      const pv = i === 0 ? 1 : isMeanMetric(metric)
        ? meanTest(c0.users, c0.sum / Math.max(1, c0.users), sdBase, ci.users, ci.sum / Math.max(1, ci.users), sdBase).pValue
        : proportionTest(c0.users, c0.conv, ci.users, ci.conv).pValue;
      point.byVariant[v.key] = {
        users: ci.users, conv: ci.conv,
        rate: isMeanMetric(metric) ? ci.sum / Math.max(1, ci.users) : ci.conv / Math.max(1, ci.users),
        probBest: pb[i], pValue: pv, alloc: alloc[i],
      };
    });
    daily.push(point);
    // MAB: 톰슨 샘플링 결과에 따라 다음 날 트래픽 재분배 (최소 5%)
    if (exp.type === 'mab' && d >= 1) {
      const floor = 0.05;
      const raw = pb.map((x) => Math.max(floor, x));
      const s = raw.reduce((a, b) => a + b, 0);
      alloc = raw.map((x) => x / s);
    }
  }
  const finalPb = isMeanMetric(metric)
    ? probBestNormal(cum.map((c) => { const mean = c.users ? c.sum / c.users : 0; return { mean, se: sdBase / Math.sqrt(Math.max(1, c.users)) }; }), 3000, 99)
    : probBestBeta(cum.map((c) => ({ n: c.users, c: c.conv })), 3000, 99);
  const variants: VariantResult[] = exp.variants.map((v, i) => {
    const c0 = cum[0], ci = cum[i];
    const mean = ci.sum / Math.max(1, ci.users);
    let t = { lift: 0, ci: [0, 0] as [number, number], pValue: 1 };
    if (i > 0) {
      t = isMeanMetric(metric)
        ? meanTest(c0.users, c0.sum / Math.max(1, c0.users), sdBase, ci.users, mean, sdBase)
        : proportionTest(c0.users, c0.conv, ci.users, ci.conv);
    }
    return {
      key: v.key, name: v.name, users: ci.users, conversions: ci.conv,
      rate: ci.conv / Math.max(1, ci.users), mean, sd: sdBase,
      lift: t.lift, ci: t.ci, pValue: t.pValue, probBest: finalPb[i],
      significant: i > 0 && t.pValue < 0.05, isControl: i === 0,
    };
  });
  const best = variants.reduce((a, b) => (b.probBest > a.probBest ? b : a));
  const winner = best.probBest >= 0.95 && (best.isControl || best.significant) ? best.key : undefined;
  const upd = new Date(); upd.setMinutes(0, 0, 0);
  return { metric, variants, daily, days, updatedAt: Math.min(upd.getTime(), exp.endAt ?? Infinity), winner, isMean: isMeanMetric(metric) };
}

/** 세부 분석 — 속성별로 그룹 결과를 나눠 봐요 */
export function breakdown(exp: Experiment, res: ExpResult, attr: string) {
  const segs: Record<string, [string, number][]> = {
    country: [['일본', 0.38], ['중국', 0.27], ['대만', 0.12], ['미국', 0.1], ['기타', 0.13]],
    device: [['모바일', 0.82], ['PC', 0.18]],
    source: [['Meta 광고', 0.3], ['Google 광고', 0.18], ['인플루언서', 0.22], ['검색·직접', 0.3]],
    newReturning: [['첫 방문', 0.78], ['재방문 환자', 0.22]],
  };
  const list = segs[attr] ?? segs.country;
  const r = mulberry32(exp.sim.seed + hashString(attr));
  return list.map(([seg, share]) => {
    const tilt = gauss(r) * 0.12;
    const rows = res.variants.map((v, i) => {
      const users = Math.round(v.users * share * (0.92 + r() * 0.16));
      const rate = Math.max(0, (res.isMean ? v.mean : v.rate) * (1 + (i ? tilt : 0) + gauss(r) * 0.03));
      const conv = Math.round(users * (res.isMean ? v.rate : rate));
      return { key: v.key, users, conv, rate };
    });
    const baseRate = rows[0].rate;
    return { seg, rows: rows.map((x) => ({ ...x, lift: baseRate ? (x.rate - baseRate) / baseRate : 0 })) };
  });
}

/** 실시간 노출 (최근 1시간) — 플래그/실험 모니터링 공통 */
export function liveExposure(seed: number, anomaly = false) {
  const r = mulberry32(seed);
  const now = Date.now();
  const pts = [];
  for (let m = 59; m >= 0; m--) {
    const t = now - m * 60_000;
    const base = 120 + Math.sin(m / 9) * 25 + r() * 18;
    const on = Math.round(base * 0.55 + r() * 8);
    const off = Math.round(base * 0.45 + r() * 8);
    const err = anomaly && m < 12 ? Math.round(18 + r() * 25 + (12 - m) * 2) : Math.round(r() * 3);
    pts.push({ t, label: `${new Date(t).getHours()}:${String(new Date(t).getMinutes()).padStart(2, '0')}`, on, off, err });
  }
  return pts;
}
export const HOURLY = HOUR;
