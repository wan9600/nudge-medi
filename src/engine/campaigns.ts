// CRM 캠페인 성과 엔진 — 발송 · 도달 · 클릭 · 전환 집계와 메시지 개인화 렌더링
import { PERSONALIZE_VARS } from '../data/catalog';
import type { Campaign, Channel, Journey } from '../data/types';
import { DAY, gauss, mulberry32, startOfDay } from '../lib/util';
import { probBestBeta, proportionTest } from '../lib/stats';

const RATES: Record<Channel, { deliver: number; reachLabel: string; clickLabel: string }> = {
  auto: { deliver: 0.96, reachLabel: '도달', clickLabel: '읽음·답장' },
  line: { deliver: 0.97, reachLabel: '도달', clickLabel: '읽음·답장' },
  wechat: { deliver: 0.95, reachLabel: '도달', clickLabel: '읽음·답장' },
  whatsapp: { deliver: 0.97, reachLabel: '도달', clickLabel: '읽음·답장' },
  kakao_alimtalk: { deliver: 0.97, reachLabel: '도달', clickLabel: '버튼 클릭' },
  sms: { deliver: 0.92, reachLabel: '도달', clickLabel: '링크 클릭' },
  email: { deliver: 0.9, reachLabel: '도달', clickLabel: '오픈' },
  webhook: { deliver: 0.996, reachLabel: '성공', clickLabel: '응답' },
};
export const channelLabels = (ch: Channel) => RATES[ch];

export interface CampaignStats {
  sent: number; delivered: number; clicked: number; converted: number; revenue: number;
  ctr: number; cvr: number; daily: { date: number; sent: number; clicked: number; converted: number }[];
  variants: { key: string; sent: number; clicked: number; converted: number; ctr: number; cvr: number; probBest: number; lift: number; pValue: number; alloc: number }[];
  failed: number; optOut: number;
}

export function campaignStats(c: Campaign): CampaignStats {
  const empty: CampaignStats = { sent: 0, delivered: 0, clicked: 0, converted: 0, revenue: 0, ctr: 0, cvr: 0, daily: [], variants: c.variants.map((v) => ({ key: v.key, sent: 0, clicked: 0, converted: 0, ctr: 0, cvr: 0, probBest: 0, lift: 0, pValue: 1, alloc: v.weight / 100 })), failed: 0, optOut: 0 };
  if (c.status === 'draft' || c.status === 'scheduled') return empty;
  const r = mulberry32(c.sim.seed);
  const rate = RATES[c.channel];
  const start = startOfDay(c.createdAt);
  const end = c.status === 'completed' ? Math.min(Date.now(), c.updatedAt) : Date.now();
  const days = Math.max(1, Math.round((startOfDay(end) - start) / DAY) + 1);
  const oneShot = c.delivery.type === 'now' || c.delivery.type === 'once';
  const lifts = c.variants.map((_, i) => (i === 0 ? 0 : [0.18, 0.31, -0.06][i - 1] ?? 0.05));
  let alloc = c.variants.map((v) => v.weight / Math.max(1, c.variants.reduce((s, x) => s + x.weight, 0)));
  const cum = c.variants.map(() => ({ sent: 0, clicked: 0, converted: 0 }));
  const daily: CampaignStats['daily'] = [];
  for (let d = 0; d < days; d++) {
    let daySent: number;
    if (oneShot) daySent = d === 0 ? c.sim.audience : 0;
    else daySent = Math.round((c.sim.audience / Math.max(7, days)) * (0.75 + r() * 0.5));
    let dc = 0, dv = 0;
    c.variants.forEach((_, i) => {
      const s = Math.round(daySent * alloc[i]);
      const ctr = Math.max(0.002, c.sim.ctr * (1 + lifts[i]) * (1 + gauss(r) * 0.04));
      const delivered = s * rate.deliver;
      const clicked = Math.round(delivered * ctr);
      const conv = Math.round(clicked * c.sim.cvr * (1 + lifts[i] * 0.3) * (0.9 + r() * 0.2));
      cum[i].sent += s; cum[i].clicked += clicked; cum[i].converted += conv;
      dc += clicked; dv += conv;
    });
    daily.push({ date: start + d * DAY, sent: daySent, clicked: dc, converted: dv });
    if (c.abMode === 'mab' && d >= 1) {
      const pb = probBestBeta(cum.map((x) => ({ n: Math.round(x.sent * rate.deliver), c: x.clicked })), 500, d);
      const raw = pb.map((x) => Math.max(0.05, x));
      const sum = raw.reduce((a, b) => a + b, 0);
      alloc = raw.map((x) => x / sum);
    }
  }
  const pb = probBestBeta(cum.map((x) => ({ n: Math.round(x.sent * rate.deliver), c: x.clicked })), 2000, 5);
  const sent = cum.reduce((s, x) => s + x.sent, 0);
  const clicked = cum.reduce((s, x) => s + x.clicked, 0);
  const converted = cum.reduce((s, x) => s + x.converted, 0);
  const delivered = Math.round(sent * rate.deliver);
  const variants = c.variants.map((v, i) => {
    const t = proportionTest(Math.round(cum[0].sent * rate.deliver), cum[0].clicked, Math.round(cum[i].sent * rate.deliver), cum[i].clicked);
    return {
      key: v.key, sent: cum[i].sent, clicked: cum[i].clicked, converted: cum[i].converted,
      ctr: cum[i].sent ? cum[i].clicked / (cum[i].sent * rate.deliver) : 0,
      cvr: cum[i].clicked ? cum[i].converted / cum[i].clicked : 0,
      probBest: pb[i], lift: i ? t.lift : 0, pValue: i ? t.pValue : 1, alloc: alloc[i],
    };
  });
  return {
    sent, delivered, clicked, converted, revenue: converted * (48000 + Math.round(r() * 12000)),
    ctr: delivered ? clicked / delivered : 0, cvr: clicked ? converted / clicked : 0, daily, variants,
    failed: sent - delivered, optOut: Math.round(sent * 0.0012),
  };
}

export function journeyTotals(j: Journey) {
  const trig = j.nodes.find((n) => n.data.kind === 'trigger');
  const goal = j.nodes.find((n) => n.data.kind === 'goal');
  const entered = trig?.data.stats?.entered ?? 0;
  const converted = goal?.data.stats?.entered ?? 0;
  return { entered, converted, rate: entered ? converted / entered : 0, inProgress: Math.round(entered * 0.18) };
}

/** {{user.name}} / {{user.name | default: "고객"}} 형태의 개인화 변수를 렌더링 */
export function renderTemplate(text: string, overrides: Record<string, string> = {}) {
  const sample: Record<string, string> = Object.fromEntries(PERSONALIZE_VARS.map((v) => [v.key, v.sample]));
  return (text || '').replace(/\{\{\s*([\w.]+)\s*(?:\|\s*(?:default:)?\s*"?([^"}]*)"?\s*)?\}\}/g, (_, key: string, def?: string) => overrides[key] ?? sample[key] ?? def ?? '');
}
