// 통계 엔진: 빈도주의(z-test, p-value), 베이지안(가장 우수할 확률), 신뢰구간
import { gauss, mulberry32, type Rng } from './util';

export function erf(x: number) {
  const s = Math.sign(x); x = Math.abs(x);
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const t = 1 / (1 + p * x);
  const y = 1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return s * y;
}
export const normCdf = (z: number) => 0.5 * (1 + erf(z / Math.SQRT2));

/** 두 비율 비교 z-test → 양측 p-value, 상대 개선율과 95% 신뢰구간 */
export function proportionTest(n1: number, c1: number, n2: number, c2: number) {
  const p1 = n1 ? c1 / n1 : 0, p2 = n2 ? c2 / n2 : 0;
  const pp = (c1 + c2) / Math.max(1, n1 + n2);
  const se = Math.sqrt(pp * (1 - pp) * (1 / Math.max(1, n1) + 1 / Math.max(1, n2)));
  const z = se ? (p2 - p1) / se : 0;
  const pValue = 2 * (1 - normCdf(Math.abs(z)));
  const seDiff = Math.sqrt((p1 * (1 - p1)) / Math.max(1, n1) + (p2 * (1 - p2)) / Math.max(1, n2));
  const lift = p1 ? (p2 - p1) / p1 : 0;
  const ci: [number, number] = p1 ? [(p2 - p1 - 1.96 * seDiff) / p1, (p2 - p1 + 1.96 * seDiff) / p1] : [0, 0];
  return { p1, p2, z, pValue, lift, ci };
}

/** 평균 비교 (Welch 근사) */
export function meanTest(n1: number, m1: number, sd1: number, n2: number, m2: number, sd2: number) {
  const se = Math.sqrt((sd1 * sd1) / Math.max(1, n1) + (sd2 * sd2) / Math.max(1, n2));
  const z = se ? (m2 - m1) / se : 0;
  const pValue = 2 * (1 - normCdf(Math.abs(z)));
  const lift = m1 ? (m2 - m1) / m1 : 0;
  const ci: [number, number] = m1 ? [(m2 - m1 - 1.96 * se) / m1, (m2 - m1 + 1.96 * se) / m1] : [0, 0];
  return { z, pValue, lift, ci };
}

// Marsaglia–Tsang 감마 샘플러 → 베타 샘플
function gammaSample(r: Rng, k: number): number {
  if (k < 1) return gammaSample(r, k + 1) * Math.pow(r(), 1 / k);
  const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x: number, v: number;
    do { x = gauss(r); v = 1 + c * x; } while (v <= 0);
    v = v * v * v;
    const u = r();
    if (u < 1 - 0.0331 * x * x * x * x) return d * v;
    if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}
function betaSample(r: Rng, a: number, b: number) { const x = gammaSample(r, a); return x / (x + gammaSample(r, b)); }

/** 베이지안: 각 그룹이 가장 우수할 확률 (Beta(1+c, 1+n-c) 사후분포 몬테카를로) */
export function probBestBeta(groups: { n: number; c: number }[], draws = 2500, seed = 7): number[] {
  const r = mulberry32(seed);
  const wins = groups.map(() => 0);
  for (let i = 0; i < draws; i++) {
    let best = -1, bi = 0;
    groups.forEach((g, gi) => {
      const s = betaSample(r, 1 + g.c, 1 + Math.max(0, g.n - g.c));
      if (s > best) { best = s; bi = gi; }
    });
    wins[bi]++;
  }
  return wins.map((w) => w / draws);
}
/** 평균 지표용 정규 근사 */
export function probBestNormal(groups: { mean: number; se: number }[], draws = 2500, seed = 11): number[] {
  const r = mulberry32(seed);
  const wins = groups.map(() => 0);
  for (let i = 0; i < draws; i++) {
    let best = -Infinity, bi = 0;
    groups.forEach((g, gi) => { const s = g.mean + g.se * gauss(r); if (s > best) { best = s; bi = gi; } });
    wins[bi]++;
  }
  return wins.map((w) => w / draws);
}
