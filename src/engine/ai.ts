// 넛지 AI — 서버의 Claude를 먼저 쓰고, 연결이 없으면 내장 분석 엔진으로 답해요.
import { useStore } from '../store/store';
import { channelStats, funnel, insights, rangeOf, revisitCurves, revisitTargets } from './clinic';
import { computeResults } from './experiments';
import { evLabel, LANG_LABEL } from '../data/catalog';
import { fmt, pct, signedPct, won } from '../lib/util';
import type { Channel, Lang } from '../data/types';

export interface ChatMsg { role: 'user' | 'assistant'; content: string }

export function workspaceSummary() {
  const s = useStore.getState();
  const r = rangeOf('90d');
  const { rows, total } = channelStats(r);
  const fn = funnel(r)[0];
  const rc = revisitCurves('country').curves.slice(0, 5);
  const exps = s.experiments.filter((e) => e.status !== 'draft').map((e) => {
    const m = s.metrics.find((x) => x.id === e.primaryMetricId)!;
    const res = computeResults(e, m);
    return `- [${e.status}] ${e.name}: ` + res.variants.map((v) => `${v.key} ${res.isMean ? fmt(v.mean) : pct(v.rate, 1)}${v.isControl ? '' : ` (${signedPct(v.lift)}, 우수확률 ${pct(v.probBest, 0)})`}`).join(' / ');
  });
  return [
    `# 병원: ${s.settings.clinicName} (가상의 외국인 환자 중심 피부과)`,
    `## 최근 90일 전체`,
    `문의 ${total.inquiries}건, 새 환자 ${total.newPatients}명, 재방문 ${total.revisits}건, 결제액 ${won(total.revenue)}, 유치 비용 ${won(total.cost)} (수수료 ${won(total.fee)}, 고정비 ${won(total.fixed)}, 통역 ${won(total.interp)}), 할인 ${won(total.discount)}, 기여이익 ${won(total.contribution)}, 새 환자 1명당 기여이익 ${won(total.perPatient)}`,
    `## 채널별 (최근 90일)`,
    ...rows.map((x) => `- ${x.ch.name} [${x.ch.kind}, 수수료 ${x.ch.feeType === 'percent' ? `${x.ch.feeRate}%` : x.ch.feeType === 'perVisit' ? `${fmt(x.ch.feeRate)}원/건` : '없음'}, 월 고정비 ${won(x.ch.monthlyCost)}, 할인 ${x.ch.discountRate}%]: 문의 ${x.inquiries}, 문의→내원 ${pct(x.cohortVisitRate, 0)}, 새 환자 ${x.newPatients}, 결제 ${won(x.revenue)}, 비용 ${won(x.cost)}, 기여이익 ${won(x.contribution)}, 1명당 ${won(x.perPatient)}`),
    `## 유치 퍼널 (최근 90일 문의 기준)`,
    fn ? fn.steps.map((s2) => `${evLabel(s2.event)} ${s2.users}`).join(' → ') : '',
    `## 국가별 첫 내원 후 90일 재방문율`,
    ...rc.map((c) => `- ${c.name}: ${pct(c.values[6] ?? 0, 1)} (첫 내원 ${c.size}명)`),
    `## 재방문 대상 (마지막 내원 90~180일, 수신 동의): ${revisitTargets().length}명`,
    `## 실험`, ...exps,
  ].join('\n');
}

const SYSTEM = `당신은 '넛지 메디'에 내장된 AI 분석가예요. 외국인 환자를 받는 피부과의 원장·마케터·코디네이터가 묻는 질문에 병원 데이터로 답해요.
규칙:
- 토스처럼 친근한 해요체로, 핵심부터 짧게 답해요. 숫자는 데이터에 있는 값만 쓰고 지어내지 않아요.
- 판단 기준은 결제액이 아니라 '기여이익'(결제액 − 수수료 − 고정비 − 통역비)이에요.
- 실행할 수 있는 다음 행동(채널 예산 조정, 상담 실험, 재방문 메시지)을 1~3개 제안해요.
- 의료 효과를 단정하거나 과장하는 표현은 쓰지 않아요. 마크다운 제목은 쓰지 말고 필요하면 "•"를 써요.`;

async function callServer(system: string, messages: ChatMsg[], effort: 'low' | 'medium' = 'low'): Promise<string | null> {
  // 정적 배포(GitHub Pages)에는 AI 서버가 없어서 내장 분석 엔진만 써요
  if (import.meta.env.VITE_STATIC === '1' || useStore.getState().settings.aiProvider === 'local') return null;
  try {
    const r = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ system, messages, effort }) });
    if (!r.ok) return null;
    const j = await r.json();
    return j.text || null;
  } catch { return null; }
}

export async function askAssistant(history: ChatMsg[]): Promise<{ text: string; source: 'claude' | 'local' }> {
  const text = await callServer(`${SYSTEM}\n\n<clinic_data>\n${workspaceSummary()}\n</clinic_data>`, history, 'medium');
  if (text) return { text, source: 'claude' };
  return { text: localAnswer(history[history.length - 1].content), source: 'local' };
}

// ---------- 내장 분석 엔진 ----------
export function localAnswer(q: string): string {
  const has = (...w: string[]) => w.some((x) => q.includes(x));
  const r = rangeOf('90d');
  const { rows, total } = channelStats(r);
  if (has('재방문', '다시', '리텐션')) {
    const c = revisitCurves('country').curves.slice(0, 5);
    return `첫 내원 후 90일 안에 다시 온 비율을 나라별로 봤어요.\n\n${c.map((x) => `• ${x.name}: ${pct(x.values[6] ?? 0, 1)} (첫 내원 ${x.size}명)`).join('\n')}\n\n지금 마지막 내원 후 90~180일이 지난 수신 동의 환자는 ${revisitTargets().length}명이에요.\n\n다음 행동\n• 재방문 분석 화면에서 대상자에게 환자 메신저로 다음 관리 시기를 안내해보세요.\n• 재방문은 수수료가 거의 없어서, 같은 매출이라도 이익이 훨씬 커요.`;
  }
  if (has('실험', 'A/B', '테스트', '랜딩')) {
    const s = useStore.getState();
    const lines = s.experiments.filter((e) => e.status === 'running').map((e) => {
      const m = s.metrics.find((x) => x.id === e.primaryMetricId)!;
      const res = computeResults(e, m);
      const best = res.variants.reduce((a, b) => (b.probBest > a.probBest ? b : a));
      return `• ${e.name} — ${m.name} 기준 ${res.winner ? `${res.winner}안이 앞서요 (${pct(best.probBest, 0)})` : '아직 판단하기 일러요'}`;
    });
    return `진행 중인 실험이에요.\n\n${lines.join('\n')}\n\n우수할 확률이 95%를 넘으면 결과 화면에서 바로 적용할 수 있어요.`;
  }
  if (has('퍼널', '전환', '노쇼', '이탈')) {
    const fn = funnel(r)[0];
    const worst = fn.steps.slice(1).reduce((a, b) => (b.fromPrev < a.fromPrev ? b : a));
    return `최근 90일 문의 ${fmt(fn.steps[0].users)}건의 흐름이에요.\n\n${fn.steps.map((s2) => `• ${evLabel(s2.event)} ${fmt(s2.users)} (${pct(s2.fromStart, 0)})`).join('\n')}\n\n가장 많이 빠지는 곳은 '${evLabel(worst.event)}' 단계예요 (이전 단계 대비 ${pct(worst.fromPrev, 0)}).\n\n다음 행동\n• 첫 상담 응답 내용을 A/B 테스트해보세요.\n• 예약 후 리마인드 메시지로 노쇼를 줄여보세요.`;
  }
  const ins = insights();
  return `최근 90일을 요약했어요.\n\n• 새 환자 ${fmt(total.newPatients)}명 · 결제액 ${won(total.revenue)}\n• 유치 비용 ${won(total.cost)} · 기여이익 ${won(total.contribution)}\n• 새 환자 1명당 기여이익 ${won(total.perPatient)}\n• 채널 ${rows.filter((x) => x.newPatients).length}곳에서 환자가 왔어요\n\n${ins.slice(0, 3).map((i) => `• ${i.title} — ${i.body}`).join('\n')}`;
}

// ---------- 다국어 카피라이팅 ----------
const FALLBACK: Record<Lang, (g: string) => { title: string; body: string }[]> = {
  ja: (g) => [
    { title: '', body: `{{patient.name}}様、前回のご来院から少し時間が経ちました。${g ? `${g}について` : '次のケアについて'}ご案内します。ご予約はこのトークからどうぞ😊` },
    { title: '', body: `{{patient.name}}様、次のソウル旅行のご予定はありますか？{{clinic.name}}で次のケアのご予約を承っています。` },
    { title: '', body: `{{patient.name}}様、{{clinic.name}}です。お肌の調子はいかがですか？気になることがあればいつでもご相談ください。` },
  ],
  zh: (g) => [
    { title: '', body: `{{patient.name}}您好，距离您上次来院已经有一段时间了。${g ? `关于${g}，` : ''}我们为您整理了下一次护理的建议。` },
    { title: '', body: `{{patient.name}}您好，最近有来首尔的计划吗？{{clinic.name}}可以为您预约下一次护理。` },
    { title: '', body: `{{patient.name}}您好，这里是{{clinic.name}}。皮肤状态还好吗？有任何问题随时在这里咨询我们。` },
  ],
  'zh-TW': (g) => [
    { title: '', body: `{{patient.name}}您好，距離您上次來院已經有一段時間了。${g ? `關於${g}，` : ''}我們為您整理了下一次保養的建議。` },
    { title: '', body: `{{patient.name}}您好，最近有來首爾的計畫嗎？{{clinic.name}}可以為您預約下一次保養。` },
    { title: '', body: `{{patient.name}}您好，這裡是{{clinic.name}}。皮膚狀況還好嗎？有任何問題隨時在這裡詢問我們。` },
  ],
  en: (g) => [
    { title: '', body: `Hi {{patient.name}}, it's been a while since your last visit. ${g ? `Here's a quick note about ${g}. ` : ''}Reply here to book your next session.` },
    { title: '', body: `Hi {{patient.name}} 👋 Planning a trip to Seoul soon? {{clinic.name}} can save a spot for your next treatment.` },
    { title: '', body: `Hi {{patient.name}}, this is {{clinic.name}}. How is your skin doing? Message us anytime if you have questions.` },
  ],
  th: () => [{ title: '', body: 'สวัสดีค่ะ {{patient.name}} ถึงเวลาดูแลผิวครั้งถัดไปแล้วนะคะ ตอบกลับข้อความนี้เพื่อจองได้เลยค่ะ' }],
  vi: () => [{ title: '', body: 'Xin chào {{patient.name}}, đã đến lúc chăm sóc da lần tiếp theo. Trả lời tin nhắn này để đặt lịch nhé.' }],
  ko: (g) => [{ title: '', body: `{{patient.name}}님, 지난 내원 후 시간이 조금 지났어요. ${g ? `${g} 관련해서 ` : ''}다음 관리 시기를 안내해 드려요.` }],
};

export async function generateCopy(goal: string, channel: Channel, lang: Lang): Promise<{ title: string; body: string }[]> {
  const prompt = `채널: ${channel}\n언어: ${LANG_LABEL[lang]}\n목표: ${goal}\n\n이 목표로 서로 다른 톤의 메시지 3개를 ${LANG_LABEL[lang]}로 써주세요. 개인화 변수는 {{patient.name}}, {{clinic.name}}, {{patient.last_treatment}} 형식만 써요. 본문은 메신저에 맞게 2~3문장.\n의료 효과를 단정하거나 과장하지 말고, 할인은 목표에 있을 때만 언급해요.\n반드시 JSON 배열만 출력: [{"title":"","body":"..."}]`;
  const text = await callServer('당신은 외국인 환자에게 보내는 병원 메시지를 쓰는 다국어 CRM 카피라이터예요. 현지인이 쓰는 자연스러운 말투로, 짧고 정중하게 써요.', [{ role: 'user', content: prompt }]);
  if (text) {
    try { const m = text.match(/\[[\s\S]*\]/); if (m) return JSON.parse(m[0]); } catch { /* 내장 템플릿으로 */ }
  }
  return FALLBACK[lang](goal.trim());
}
