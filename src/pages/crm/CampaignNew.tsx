import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Plus, Sparkles, Trash } from 'lucide-react';
import { useStore, ME } from '../../store/store';
import { audienceSize } from '../../engine/clinic';
import { generateCopy } from '../../engine/ai';
import { CHANNELS, LANG_LABEL, PERSONALIZE_VARS, evLabel } from '../../data/catalog';
import type { Campaign, Channel, Lang, MessageContent } from '../../data/types';
import { Banner, Button, Card, Choice, Code, Field, IBox, Segmented, Switch, cx, toast } from '../../components/ui';
import { CondChips, ConditionEditor, EventSelect } from '../../components/shared';
import { PhonePreview } from '../../components/PhonePreview';
import { Q, Wizard } from '../../components/Wizard';
import { fmt, uid, WEEKDAYS } from '../../lib/util';
import { deliveryText } from './Campaigns';

const STEPS = ['채널', '대상', '시점', '메시지', '발송 규칙', '전환 목표', '확인'];
const CTR: Record<Channel, number> = { auto: 0.32, line: 0.3, wechat: 0.28, whatsapp: 0.34, kakao_alimtalk: 0.25, sms: 0.06, email: 0.18, webhook: 0.99 };
const defaultLang = (ch: Channel): Lang => (ch === 'line' ? 'ja' : ch === 'wechat' ? 'zh' : ch === 'kakao_alimtalk' ? 'ko' : 'en');
const defaultContent = (ch: Channel, key = 'A', weight = 100): MessageContent => {
  if (ch === 'kakao_alimtalk') return { key, weight, lang: 'ko', templateCode: 'BOOKING_CONFIRM_01', title: '', body: '[넛지 데모의원] 예약이 확정됐어요\n\n{{patient.name}}님, {{booking.date}} {{booking.time}} 예약이 확정됐어요.', buttons: [{ text: '예약 확인', action: 'https://demo-clinic.example/booking' }] };
  if (ch === 'webhook') return { key, weight, title: '웹훅', body: '', webhookUrl: 'https://', payload: JSON.stringify({ patientId: '{{patient.id}}', event: 'booking' }, null, 2) };
  if (ch === 'email') return { key, weight, lang: 'en', title: 'Your next visit at {{clinic.name}}', body: 'Hi {{patient.name}},\n\nThank you for visiting us. Here is a quick note about your next care schedule.', buttons: [{ text: 'Book a visit', action: 'https://demo-clinic.example/en/booking' }] };
  if (ch === 'sms') return { key, weight, lang: 'en', title: '', body: '[Nudge Demo Clinic] Hi {{patient.name}}, your next care visit is due. Reply or book: demo-clinic.example/b' };
  const lang = defaultLang(ch);
  const body = lang === 'ja' ? '{{patient.name}}様、{{clinic.name}}です。次のケアにちょうど良い時期になりました。ご予約はこのトークからどうぞ😊' : lang === 'zh' ? '{{patient.name}}您好，这里是{{clinic.name}}。下一次护理的时间到了，可以直接在这里预约。' : 'Hi {{patient.name}}, this is {{clinic.name}}. It\'s a good time for your next care session — reply here to book.';
  return { key, weight, lang, title: '', body, buttons: [{ text: lang === 'ja' ? '予約する' : lang === 'zh' ? '立即预约' : 'Book now', action: 'https://demo-clinic.example/booking' }] };
};

export default function CampaignNew() {
  const nav = useNavigate();
  const { id } = useParams();
  const [sp] = useSearchParams();
  const s = useStore();
  const existing = id ? s.campaigns.find((c) => c.id === id) : undefined;
  const [step, setStep] = useState(existing ? 3 : 0);
  const [c, setC] = useState<Campaign>(existing ? structuredClone(existing) : {
    id: uid('cp'), name: '', channel: 'auto', status: 'draft',
    audience: sp.get('cohort') ? { type: 'cohort', cohortId: sp.get('cohort')! } : { type: 'all' },
    delivery: { type: 'now' }, abMode: 'none', variants: [defaultContent('auto')],
    rules: { dedupeDays: 7, useGlobalFatigue: true, rateLimit: 0, quietHours: true, quietStart: '21:00', quietEnd: '08:00', localTime: true, tags: [] },
    goal: { event: 'booking', hours: 168 }, createdAt: Date.now(), updatedAt: Date.now(), owner: ME, sim: { audience: 0, seed: Math.floor(Math.random() * 1e5), ctr: 0.32, cvr: 0.1 },
  });
  const [vi, setVi] = useState(0);
  const [aiGoal, setAiGoal] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiSugs, setAiSugs] = useState<{ title: string; body: string }[]>([]);
  const set = (p: Partial<Campaign>) => setC({ ...c, ...p });
  const v = c.variants[Math.min(vi, c.variants.length - 1)];
  const setV = (p: Partial<MessageContent>) => set({ variants: c.variants.map((x, i) => (i === vi ? { ...x, ...p } : x)) });
  const ch = CHANNELS[c.channel];
  const segment = s.segments.find((x) => x.id === c.audience.cohortId);
  const aud = useMemo(() => audienceSize(c.audience, c.channel), [c.audience, c.channel, s.segments]);
  const sumW = c.variants.reduce((a, x) => a + x.weight, 0);
  const canNext = [true, c.audience.type !== 'cohort' || !!segment, c.delivery.type !== 'once' || !!c.delivery.sendAt,
    (c.abMode === 'none' || sumW === 100) && c.variants.every((x) => (c.channel === 'webhook' ? /^https?:\/\/.+/.test(x.webhookUrl ?? '') : x.body.trim().length > 0)), true, true, !!c.name.trim()][step];
  const chooseChannel = (channel: Channel) => set({ channel, variants: [defaultContent(channel)], abMode: 'none', delivery: channel === 'kakao_alimtalk' ? { type: 'api' } : c.delivery, sim: { ...c.sim, ctr: CTR[channel] } });
  const setAb = (abMode: Campaign['abMode']) => {
    if (abMode === 'none') { set({ abMode, variants: [{ ...c.variants[0], weight: 100 }] }); setVi(0); return; }
    const vs = c.variants.length >= 2 ? c.variants : [c.variants[0], { ...c.variants[0], key: 'B' }];
    set({ abMode, variants: vs.map((x, i) => ({ ...x, weight: Math.floor(100 / vs.length) + (i < 100 % vs.length ? 1 : 0) })) });
  };
  const addVariant = () => { const n = c.variants.length + 1; set({ variants: [...c.variants, { ...v, key: String.fromCharCode(64 + n) }].map((x, i) => ({ ...x, weight: Math.floor(100 / n) + (i < 100 % n ? 1 : 0) })) }); setVi(n - 1); };
  const save = (status: Campaign['status']) => {
    const mul = c.delivery.type === 'event' || c.delivery.type === 'repeat' ? 2.2 : c.delivery.type === 'api' ? 2.5 : 1;
    const next: Campaign = { ...c, status, updatedAt: Date.now(), createdAt: existing?.createdAt ?? Date.now(), sim: { ...c.sim, audience: Math.max(30, Math.round(aud.reachable * mul)) } };
    s.upsert('campaigns', next);
    toast(status === 'draft' ? '임시 저장했어요' : status === 'scheduled' ? `${c.delivery.sendAt?.replace('T', ' ')}에 보낼게요` : '캠페인을 시작했어요');
    nav(`/crm/campaigns/${next.id}`);
  };
  const finalStatus: Campaign['status'] = c.delivery.type === 'once' ? 'scheduled' : 'running';
  const messengerChannel = ['auto', 'line', 'wechat', 'whatsapp'].includes(c.channel);
  const preview = step >= 3 && step <= 4 ? <div className="col gap12 center"><PhonePreview channel={c.channel} m={v} />{c.channel === 'auto' && <span className="t6 subtle" style={{ textAlign: 'center' }}>자동 선택은 환자 나라에 맞는 메신저로 보내요.<br />미리보기는 {LANG_LABEL[v.lang ?? 'en']} 기준이에요.</span>}</div> : undefined;

  return (
    <Wizard step={step} total={STEPS.length} title={`${existing ? '캠페인 수정' : '새 캠페인'} · ${STEPS[step]}`} dirty onClose={() => nav(existing ? `/crm/campaigns/${existing.id}` : '/crm/campaigns')} onBack={() => setStep(step - 1)}
      next={() => (step === STEPS.length - 1 ? save(finalStatus) : setStep(step + 1))} nextDisabled={!canNext}
      nextLabel={step === STEPS.length - 1 ? (finalStatus === 'scheduled' ? '예약하기' : '캠페인 시작하기') : '다음'}
      secondary={step >= 3 ? <Button variant="grey" size="xl" onClick={() => (c.name ? save('draft') : setStep(STEPS.length - 1))}>임시 저장</Button> : undefined} preview={preview}>
      {step === 0 && (<>
        <Q title="어떤 채널로 보낼까요?" desc="외국인 환자는 나라마다 쓰는 메신저가 달라요. 자동 선택을 고르면 일본은 LINE, 중국은 WeChat, 영어권은 WhatsApp으로 나눠 보내요." />
        <div className="grid g2" style={{ gap: 12 }}>
          {(Object.keys(CHANNELS) as Channel[]).map((k) => <Choice key={k} selected={c.channel === k} onClick={() => chooseChannel(k)} icon={<IBox tone={CHANNELS[k].color} size="lg">{CHANNELS[k].emoji}</IBox>} title={CHANNELS[k].label} desc={CHANNELS[k].desc} />)}
        </div>
      </>)}
      {step === 1 && (<>
        <Q title="누구에게 보낼까요?" desc="국가·유입 채널·내원 시기·누적 결제 같은 조건으로 고를 수 있어요." />
        <div className="col gap12">
          <Choice selected={c.audience.type === 'all'} onClick={() => set({ audience: { ...c.audience, type: 'all' } })} icon={<IBox tone="grey">👥</IBox>} title="모든 환자" desc="이벤트 기반 발송(예약 확정 안내 등)에 알맞아요" />
          <Choice selected={c.audience.type === 'cohort'} onClick={() => set({ audience: { ...c.audience, type: 'cohort', cohortId: c.audience.cohortId ?? s.segments[0]?.id } })} icon={<IBox tone="blue">🎯</IBox>} title="환자 그룹 고르기" desc="미리 만들어둔 그룹에게 보내요" />
          <Choice selected={c.audience.type === 'conditions'} onClick={() => set({ audience: { ...c.audience, type: 'conditions', conditions: c.audience.conditions ?? [{ attr: 'country', op: 'in', values: ['일본'] }] } })} icon={<IBox tone="purple">🧩</IBox>} title="조건 직접 정하기" desc="예: 대만 · 리프팅 · 마지막 내원 120일 이상" />
        </div>
        {c.audience.type === 'cohort' && <div className="col gap8 mt20">{s.segments.map((g) => <button key={g.id} className={cx('choice', c.audience.cohortId === g.id && 'selected')} style={{ padding: 12 }} onClick={() => set({ audience: { ...c.audience, cohortId: g.id } })}><span style={{ fontSize: 20 }}>{g.emoji}</span><div className="grow"><div className="t5 strong">{g.name}</div><div className="t7 subtle">{g.desc}</div></div></button>)}</div>}
        {c.audience.type === 'conditions' && <div className="mt20"><ConditionEditor conds={c.audience.conditions ?? []} onChange={(conditions) => set({ audience: { ...c.audience, conditions } })} /></div>}
        <div className="mt24" /><Field label="제외할 환자 (선택)"><select className="select" value={c.audience.excludeCohortId ?? ''} onChange={(e) => set({ audience: { ...c.audience, excludeCohortId: e.target.value || undefined } })}><option value="">제외하지 않기</option>{s.segments.map((g) => <option key={g.id} value={g.id}>{g.emoji} {g.name}</option>)}</select></Field>
        <div className="box blue mt24 flex center gap12"><span style={{ fontSize: 28 }}>📮</span><div><div className="t4">지금 기준 약 {fmt(aud.reachable)}명에게 보낼 수 있어요</div><div className="t6 mt4">조건에 맞는 환자 {fmt(aud.total)}명 중 {ch.messenger && ch.messenger !== 'any' ? `${ch.short}를 쓰고 ` : ''}{c.channel === 'kakao_alimtalk' || c.channel === 'webhook' ? '' : '마케팅 수신에 동의한 '}환자만 넣었어요</div></div></div>
      </>)}
      {step === 2 && (<>
        <Q title="언제 보낼까요?" desc="정해진 시간에 보내거나, 예약·내원 같은 행동이 일어나는 순간 자동으로 보낼 수 있어요." />
        <div className="grid g2" style={{ gap: 10 }}>
          {([['now', '⚡', '지금 바로', '확인 후 바로 보내요'], ['once', '📅', '예약 발송', '원하는 날짜와 시간에'], ['repeat', '🔁', '반복 발송', '예: 매주 화요일 11시'], ['event', '🎯', '행동 기반 (트리거)', '예약 확정·내원 후 자동으로'], ['api', '🔌', 'API 발송', '상담 인박스·예약 시스템에서 호출']] as const).map(([t, e, title, desc]) => (
            <Choice key={t} selected={c.delivery.type === t} onClick={() => set({ delivery: { ...c.delivery, type: t, ...(t === 'repeat' && !c.delivery.repeat ? { repeat: { everyWeeks: 1, days: [2], time: '11:00' } } : {}), ...(t === 'event' && !c.delivery.trigger ? { trigger: { event: 'visit', filters: [], delayMin: 1440 } } : {}) } })} icon={<span style={{ fontSize: 22 }}>{e}</span>} title={title} desc={desc} />
          ))}
        </div>
        <div className="mt24">
          {c.delivery.type === 'once' && <Field label="발송 일시 (한국 시간)"><input className="input" type="datetime-local" value={c.delivery.sendAt ?? ''} onChange={(e) => set({ delivery: { ...c.delivery, sendAt: e.target.value } })} /></Field>}
          {c.delivery.type === 'repeat' && c.delivery.repeat && (() => {
            const r = c.delivery.repeat; const setR = (p: Partial<typeof r>) => set({ delivery: { ...c.delivery, repeat: { ...r, ...p } } });
            return (<Card style={{ boxShadow: 'none', border: '1px solid var(--grey200)' }}>
              <div className="flex gap8 center wrap t5"><select className="select sm" style={{ width: 110 }} value={r.everyWeeks} onChange={(e) => setR({ everyWeeks: Number(e.target.value) })}>{[1, 2, 4].map((n) => <option key={n} value={n}>{n === 1 ? '매주' : `${n}주마다`}</option>)}</select>
                <div className="flex gap4">{WEEKDAYS.map((d, i) => <button key={d} className={cx('chip sm blue', r.days.includes(i) && 'active')} onClick={() => setR({ days: r.days.includes(i) ? r.days.filter((x) => x !== i) : [...r.days, i].sort() })}>{d}</button>)}</div>
                <input className="input sm" type="time" style={{ width: 120 }} value={r.time} onChange={(e) => setR({ time: e.target.value })} /></div>
              <div className="t6 blue mt12">“{deliveryText(c)}”마다 그 시점의 대상 환자에게 보내요{c.rules.localTime ? ' (환자 현지 시간 기준)' : ''}</div>
            </Card>);
          })()}
          {c.delivery.type === 'event' && c.delivery.trigger && (() => {
            const t = c.delivery.trigger; const setT = (p: Partial<typeof t>) => set({ delivery: { ...c.delivery, trigger: { ...t, ...p } } });
            return (<Card style={{ boxShadow: 'none', border: '1px solid var(--grey200)' }}>
              <Field label="이 일이 일어나면"><EventSelect value={t.event} onChange={(event) => setT({ event })} /></Field>
              <Field label="얼마 뒤에 보낼까요?"><select className="select" value={t.delayMin} onChange={(e) => setT({ delayMin: Number(e.target.value) })}>{[0, 60, 1440, 4320, 10080, 43200, 129600].map((m) => <option key={m} value={m}>{m === 0 ? '바로' : m < 1440 ? `${m / 60}시간 뒤` : `${m / 1440}일 뒤`}</option>)}</select></Field>
              <Field label="그 사이 이 일이 생기면 보내지 않아요"><EventSelect value={t.cancelEvent ?? ''} allowEmpty="취소 조건 없음" onChange={(cancelEvent) => setT({ cancelEvent: cancelEvent || undefined })} /></Field>
            </Card>);
          })()}
          {c.delivery.type === 'api' && <Code>{`curl -X POST https://api.nudge.example/v1/campaigns/${c.id}/send \\\n  -H "Authorization: Bearer $NUDGE_API_KEY" \\\n  -d '{"patientId":"P-241032","booking":{"date":"12/14","time":"14:30"}}'`}</Code>}
        </div>
      </>)}
      {step === 3 && (<>
        <Q title="어떤 메시지를 보낼까요?" desc="환자 이름, 지난 시술, 예약 일시 같은 개인화 변수를 넣을 수 있어요. 현지 언어로 쓰면 답장률이 높아요." />
        <Field label="메시지 테스트"><Segmented value={c.abMode} onChange={setAb} options={[{ value: 'none', label: '하나만 보내기' }, { value: 'ab', label: 'A/B 테스트' }, { value: 'mab', label: 'MAB (자동 최적화)' }]} /></Field>
        {c.abMode !== 'none' && (
          <div className="flex gap8 center mt16 wrap">
            {c.variants.map((x, i) => <button key={x.key} className={cx('chip', i === vi && 'active')} onClick={() => setVi(i)}>{x.key}안 {c.abMode === 'ab' && `· ${x.weight}%`}</button>)}
            {c.variants.length < 4 && <button className="chip" onClick={addVariant}><Plus size={14} />추가</button>}
            {c.variants.length > 2 && <Button variant="ghost" size="sm" onClick={() => { set({ variants: c.variants.filter((_, i) => i !== vi).map((x, i, arr) => ({ ...x, key: String.fromCharCode(65 + i), weight: Math.floor(100 / arr.length) + (i < 100 % arr.length ? 1 : 0) })) }); setVi(0); }}><Trash size={14} /> {v.key}안 삭제</Button>}
            {c.abMode === 'ab' && <><span className="grow" /><span className="t6">비율</span><input className="input sm" type="number" style={{ width: 70 }} value={v.weight} onChange={(e) => setV({ weight: Number(e.target.value) })} /><span className={cx('t6 strong', sumW === 100 ? 'green' : 'red')}>합계 {sumW}%</span></>}
          </div>
        )}
        {c.abMode === 'mab' && <div className="mt12"><Banner>MAB는 답장·클릭 반응을 보고 가장 효과적인 소재에 자동으로 더 많이 보내요.</Banner></div>}
        <div className="mt24">
          {c.channel === 'webhook' ? (<>
            <Field label="웹훅 URL"><input className="input mono" value={v.webhookUrl} onChange={(e) => setV({ webhookUrl: e.target.value })} /></Field>
            <Field label="보낼 데이터 (JSON)"><textarea className="textarea code" rows={8} value={v.payload} onChange={(e) => setV({ payload: e.target.value })} /></Field>
          </>) : (<>
            {c.channel !== 'kakao_alimtalk' && <Field label="언어"><select className="select" value={v.lang ?? 'en'} onChange={(e) => setV({ lang: e.target.value as Lang })}>{(Object.keys(LANG_LABEL) as Lang[]).map((l) => <option key={l} value={l}>{LANG_LABEL[l]}</option>)}</select></Field>}
            {c.channel === 'kakao_alimtalk' && (
              <Field label="알림톡 템플릿" help="카카오 검수를 통과한 템플릿만 쓸 수 있어요 (정보성 메시지)">
                <select className="select" value={v.templateCode} onChange={(e) => { const t = s.templates.find((x) => x.code === e.target.value)!; setV({ templateCode: t.code, body: t.body.replace('#{환자명}', '{{patient.name}}').replace('#{예약일시}', '{{booking.date}} {{booking.time}}').replace('#{예약시간}', '{{booking.time}}'), buttons: t.buttons.map((b) => ({ text: b, action: '' })) }); }}>
                  {s.templates.map((t) => <option key={t.code} value={t.code} disabled={t.status !== 'approved'}>{t.name} ({t.code}){t.status === 'approved' ? '' : t.status === 'reviewing' ? ' · 검수 중' : ' · 반려'}</option>)}
                </select>
              </Field>
            )}
            {c.channel === 'email' && <Field label="제목"><input className="input" value={v.title} onChange={(e) => setV({ title: e.target.value })} /></Field>}
            <Field label="내용" right={<span className="t7 subtle">{v.body.length}자</span>}><textarea className="textarea" rows={5} value={v.body} onChange={(e) => setV({ body: e.target.value })} /></Field>
            <div className="flex gap6 wrap mt8">{PERSONALIZE_VARS.map((p) => <button key={p.key} className="chip sm" onClick={() => setV({ body: `${v.body}{{${p.key}}}` })} title={`예: ${p.sample}`}>+ {p.label}</button>)}</div>
            {c.channel !== 'kakao_alimtalk' && (
              <div className="box mt16" style={{ background: 'linear-gradient(135deg,#F4F8FF,#F9F0FC)' }}>
                <div className="t5 strong flex center gap6"><Sparkles size={16} color="var(--blue500)" /> AI로 {LANG_LABEL[v.lang ?? 'en']} 문구 만들기</div>
                <div className="flex gap8 mt12"><input className="input sm" value={aiGoal} placeholder="예: 리프팅 3개월 지난 환자에게 다음 관리 안내" onChange={(e) => setAiGoal(e.target.value)} /><Button size="sm" loading={aiBusy} onClick={async () => { setAiBusy(true); setAiSugs(await generateCopy(aiGoal, c.channel, v.lang ?? 'en')); setAiBusy(false); }}>만들기</Button></div>
                {aiSugs.map((sg, i) => <button key={i} className="choice mt8" style={{ padding: 12 }} onClick={() => { setV({ body: sg.body, title: sg.title || v.title }); toast(`${v.key}안에 적용했어요`); }}><div className="t6">{sg.body}</div></button>)}
                <div className="t7 subtle mt8">의료 효과를 단정하는 표현은 쓰지 않아요. 보내기 전에 현지어를 아는 직원이 한 번 확인해주세요.</div>
              </div>
            )}
            {(messengerChannel || c.channel === 'kakao_alimtalk' || c.channel === 'email') && (
              <Field label="버튼" right={(v.buttons?.length ?? 0) < 2 && <Button variant="weak" size="sm" onClick={() => setV({ buttons: [...(v.buttons ?? []), { text: 'Book', action: 'https://' }] })}>버튼 추가</Button>}>
                {(v.buttons ?? []).map((b, i) => <div key={i} className="flex gap8"><input className="input sm" value={b.text} placeholder="버튼 문구" onChange={(e) => setV({ buttons: v.buttons!.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })} /><input className="input sm mono" value={b.action} placeholder="링크" onChange={(e) => setV({ buttons: v.buttons!.map((x, j) => (j === i ? { ...x, action: e.target.value } : x)) })} /><Button variant="ghost" size="sm" iconOnly onClick={() => setV({ buttons: v.buttons!.filter((_, j) => j !== i) })}><Trash size={14} /></Button></div>)}
              </Field>
            )}
            {messengerChannel && <div className="flex between center mt20"><div><div className="t5 strong">이미지 넣기</div><div className="t7 subtle">시술 전후 사진은 의료광고 규정 때문에 쓰지 않아요</div></div><Switch checked={!!v.imageUrl} onChange={(on) => setV({ imageUrl: on ? 'gradient:blue' : undefined })} /></div>}
            {(c.channel === 'sms' || messengerChannel || c.channel === 'email') && <div className="flex between center mt20"><div><div className="t5 strong">광고성 메시지예요</div><div className="t7 subtle">할인·프로모션이면 켜주세요. 수신 동의한 환자에게만 가고 수신거부 안내가 붙어요</div></div><Switch checked={!!v.isAd} onChange={(isAd) => setV({ isAd })} /></div>}
          </>)}
        </div>
      </>)}
      {step === 4 && (<>
        <Q title="발송 규칙을 정해주세요" desc="같은 환자에게 너무 자주 가지 않게 하고, 환자가 사는 곳의 밤 시간에는 보내지 않아요." />
        <Card style={{ boxShadow: 'none', border: '1px solid var(--grey200)' }}>
          <div className="flex between center"><div><div className="t5 strong">중복 발송 막기</div><div className="t7 subtle">같은 환자에게 이 메시지를 다시 보내지 않아요</div></div><div className="flex center gap8 t6"><input className="input sm" type="number" min={0} style={{ width: 70 }} value={c.rules.dedupeDays} onChange={(e) => set({ rules: { ...c.rules, dedupeDays: Number(e.target.value) } })} />일 동안 1번</div></div>
          <div className="divider" />
          <div className="flex between center"><div><div className="t5 strong">전체 피로도 정책 따르기</div><div className="t7 subtle">하루 최대 {s.settings.fatigue.maxPerDay}건 · 주 {s.settings.fatigue.maxPerWeek}건</div></div><Switch checked={c.rules.useGlobalFatigue} onChange={(useGlobalFatigue) => set({ rules: { ...c.rules, useGlobalFatigue } })} /></div>
          <div className="divider" />
          <div className="flex between center"><div><div className="t5 strong">밤에는 보내지 않기</div><div className="t7 subtle">제한 시간에 걸리면 끝난 직후 보내요</div></div><Switch checked={c.rules.quietHours} onChange={(quietHours) => set({ rules: { ...c.rules, quietHours } })} /></div>
          {c.rules.quietHours && <div className="col gap12 mt12">
            <div className="flex gap8 center t6"><input className="input sm" type="time" style={{ width: 120 }} value={c.rules.quietStart} onChange={(e) => set({ rules: { ...c.rules, quietStart: e.target.value } })} />부터<input className="input sm" type="time" style={{ width: 120 }} value={c.rules.quietEnd} onChange={(e) => set({ rules: { ...c.rules, quietEnd: e.target.value } })} />까지</div>
            <div className="flex between center"><span className="t6">환자 현지 시간 기준으로 계산하기 (도쿄·LA 등)</span><Switch sm checked={c.rules.localTime} onChange={(localTime) => set({ rules: { ...c.rules, localTime } })} /></div>
          </div>}
          <div className="divider" />
          <div className="flex between center"><div><div className="t5 strong">발송 속도 제한</div><div className="t7 subtle">메신저 API 한도를 넘지 않게 분당 발송량을 제한해요 (0은 제한 없음)</div></div><div className="flex center gap8 t6"><input className="input sm" type="number" style={{ width: 100 }} value={c.rules.rateLimit} onChange={(e) => set({ rules: { ...c.rules, rateLimit: Number(e.target.value) } })} />건/분</div></div>
        </Card>
      </>)}
      {step === 5 && (<>
        <Q title="어떤 행동을 전환으로 볼까요?" desc="읽음·답장만이 아니라 실제 예약·내원까지 이어졌는지 자동으로 측정해요." />
        <Field label="전환 이벤트"><EventSelect value={c.goal.event} onChange={(event) => set({ goal: { ...c.goal, event } })} /></Field>
        <Field label="전환 인정 기간"><Segmented value={c.goal.hours} onChange={(hours) => set({ goal: { ...c.goal, hours } })} options={[24, 72, 168, 720, 1440].map((h) => ({ value: h, label: `${h / 24}일` }))} /></Field>
        <div className="box mt24 t6 muted">메시지를 받은 뒤 {c.goal.hours / 24}일 안에 '{evLabel(c.goal.event)}'이(가) 일어나면 전환으로 셀게요.</div>
      </>)}
      {step === 6 && (<>
        <Q title="마지막으로 확인해주세요" desc="캠페인 이름을 정하고 시작하면 성과 리포트가 자동으로 만들어져요." />
        <Field label="캠페인 이름"><input className="input" autoFocus value={c.name} placeholder="예: 대만 환자 리프팅 재방문 안내" onChange={(e) => set({ name: e.target.value })} /></Field>
        <Card className="mt20" style={{ boxShadow: 'none', border: '1px solid var(--grey200)' }}>
          <dl className="kv">
            <dt>채널</dt><dd>{ch.emoji} {ch.label}</dd>
            <dt>대상</dt><dd>{c.audience.type === 'all' ? '모든 환자' : c.audience.type === 'cohort' ? `${segment?.emoji} ${segment?.name}` : <CondChips conds={c.audience.conditions ?? []} />} <span className="subtle">· 약 {fmt(aud.reachable)}명</span></dd>
            <dt>시점</dt><dd>{deliveryText(c)}</dd>
            <dt>메시지</dt><dd>{c.abMode === 'none' ? `1개 · ${LANG_LABEL[c.variants[0].lang ?? 'ko']}` : `${c.abMode === 'mab' ? 'MAB' : 'A/B 테스트'} · ${c.variants.length}안`}</dd>
            <dt>규칙</dt><dd>{c.rules.dedupeDays}일 중복 방지 · {c.rules.quietHours ? `밤 ${c.rules.quietStart}~${c.rules.quietEnd} 제한${c.rules.localTime ? ' (현지 시간)' : ''}` : '야간 제한 없음'}</dd>
            <dt>전환 목표</dt><dd>{evLabel(c.goal.event)} · {c.goal.hours / 24}일</dd>
          </dl>
        </Card>
        <div className="mt20"><PhonePreview channel={c.channel} m={c.variants[0]} /></div>
      </>)}
    </Wizard>
  );
}
