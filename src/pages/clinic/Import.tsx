import { useMemo, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { useStore, ME } from '../../store/store';
import { patients } from '../../engine/clinic';
import { CATEGORIES, KIND_META } from '../../data/catalog';
import { Badge, Banner, Button, Card, Empty, PageHeader, toast } from '../../components/ui';
import { dateTime, fmt, uid, won } from '../../lib/util';

interface Row { line: number; key: string; date: string; amount: number; category: string; patientId?: string; error?: string }

function parse(text: string): Row[] {
  const all = patients();
  const byId = new Map(all.map((p) => [p.id, p]));
  const byCode = new Map<string, string>();
  all.forEach((p) => { if (p.linkCode.startsWith('REF-')) byCode.set(p.linkCode, p.id); });
  return text.replace(/^﻿/, '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(1).map((l, i) => {
    const [key = '', date = '', amount = '', category = ''] = l.split(',').map((x) => x.replace(/^"|"$/g, '').trim());
    const r: Row = { line: i + 2, key, date, amount: Number(amount.replace(/[^\d]/g, '')), category: CATEGORIES.includes(category) ? category : CATEGORIES[0] };
    const pid = byId.has(key.toUpperCase()) ? key.toUpperCase() : byCode.get(key.toUpperCase());
    if (!pid) r.error = '환자 ID·소개 코드를 찾을 수 없어요';
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) r.error = '날짜는 YYYY-MM-DD 형식이어야 해요';
    else if (!(r.amount > 0)) r.error = '결제액이 비어 있어요';
    else r.patientId = pid;
    return r;
  });
}

export default function ImportPage() {
  const s = useStore();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [file, setFile] = useState('');
  const ok = rows?.filter((r) => r.patientId) ?? [];
  const sample = useMemo(() => patients().filter((p) => p.visitCount > 0).slice(0, 3), []);
  const template = () => {
    const lines = ['환자ID 또는 소개코드,결제일,결제액,시술분류', ...sample.map((p, i) => `${p.id},${new Date().toISOString().slice(0, 10)},${(i + 1) * 450000},${p.category}`)];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = '결제내역_양식.csv';
    a.click();
  };
  const apply = () => {
    const all = new Map(patients().map((p) => [p.id, p]));
    const grouped = new Map<string, Row[]>();
    ok.forEach((r) => grouped.set(r.patientId!, [...(grouped.get(r.patientId!) ?? []), r]));
    grouped.forEach((rs, pid) => {
      const p = all.get(pid)!;
      const visits = [...p.visits];
      rs.forEach((r) => visits.push({ at: new Date(`${r.date}T14:00:00`).getTime(), amount: r.amount, category: r.category, revisit: visits.length > 0 }));
      visits.sort((a, b) => a.at - b.at);
      visits.forEach((v, i) => (v.revisit = i > 0));
      s.overridePatient(pid, { visits, consultAt: p.consultAt ?? visits[0].at, bookingAt: p.bookingAt ?? visits[0].at, noShow: false });
    });
    s.upsert('imports', { id: uid('imp'), at: Date.now(), file, rows: rows!.length, matched: ok.length, amount: ok.reduce((a, r) => a + r.amount, 0), who: ME });
    toast(`${ok.length}건을 반영했어요. 채널 성과가 바로 다시 계산돼요`);
    setRows(null); setFile('');
  };
  return (
    <div>
      <PageHeader title="데이터 가져오기" desc="전자차트 연동 없이 시작할 수 있어요. 결제 엑셀을 올리면 환자 ID나 소개 코드로 맞춰서 채널별 기여이익에 반영해요." />
      <div className="grid g-main-side">
        <div className="col gap16">
          <Card title="결제 내역 올리기" sub="CSV · 열 순서: 환자ID 또는 소개코드, 결제일(YYYY-MM-DD), 결제액, 시술분류"
            right={<Button variant="grey" size="sm" icon={<Download size={14} />} onClick={template}>양식 받기</Button>}>
            <label className="choice" style={{ justifyContent: 'center', padding: 28, borderStyle: 'dashed', cursor: 'pointer' }}>
              <Upload size={22} color="var(--blue500)" /><div><div className="t4">CSV 파일 고르기</div><div className="t7 subtle">엑셀에서 'CSV UTF-8'로 저장해 주세요</div></div>
              <input type="file" accept=".csv,.txt" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; setFile(f.name); setRows(parse(await f.text())); e.target.value = ''; }} />
            </label>
            {rows && (
              <div className="mt16">
                <div className="flex between center mb12"><span className="t5"><b>{file}</b> · {fmt(rows.length)}행 중 <b className="green">{fmt(ok.length)}건</b> 맞춤</span><span className="t6 subtle">합계 {won(ok.reduce((a, r) => a + r.amount, 0))}</span></div>
                <div className="table-wrap" style={{ maxHeight: 280, overflowY: 'auto' }}>
                  <table className="table compact"><thead><tr><th>행</th><th>키</th><th>결제일</th><th className="num">결제액</th><th>상태</th></tr></thead>
                    <tbody>{rows.slice(0, 50).map((r) => <tr key={r.line}><td className="subtle">{r.line}</td><td className="mono">{r.key}</td><td>{r.date}</td><td className="num">{r.amount ? won(r.amount) : '-'}</td><td>{r.error ? <Badge tone="red">{r.error}</Badge> : <Badge tone="green">{r.patientId}</Badge>}</td></tr>)}</tbody></table>
                </div>
                <div className="flex gap8 mt16" style={{ justifyContent: 'flex-end' }}><Button variant="grey" onClick={() => setRows(null)}>취소</Button><Button disabled={!ok.length} onClick={apply}>{fmt(ok.length)}건 반영하기</Button></div>
              </div>
            )}
          </Card>
          <Card title="월 고정비" sub="광고비·인플루언서 비용·콘텐츠 제작비를 넣으면 기여이익에 바로 반영돼요">
            <table className="table compact"><thead><tr><th>채널</th><th className="num" style={{ width: 200 }}>월 고정비 (원)</th></tr></thead>
              <tbody>{s.channels.map((c) => (
                <tr key={c.id}><td>{KIND_META[c.kind].emoji} {c.name}</td>
                  <td className="num"><input className="input sm tnum" type="number" step={100000} min={0} style={{ textAlign: 'right' }} value={c.monthlyCost} onChange={(e) => s.patch('channels', c.id, { monthlyCost: Number(e.target.value) })} /></td></tr>
              ))}</tbody></table>
          </Card>
        </div>
        <div className="col gap16">
          <Card title="가져오기 기록">
            {s.imports.length ? s.imports.map((i) => <div key={i.id} className="lrow"><div className="grow"><div className="lrow-title">{i.file}</div><div className="lrow-desc">{dateTime(i.at)} · {i.who}</div></div><div className="lrow-right t6 tnum">{fmt(i.matched)}/{fmt(i.rows)}건<br />{won(i.amount)}</div></div>) : <Empty emoji="📄" title="아직 올린 파일이 없어요" />}
          </Card>
          <Card title="연동으로 자동화하기">
            <div className="col gap12 t6">
              <div className="flex between center"><span>상담 인박스 (웹훅)</span><Badge tone={s.settings.integrations.inbox_webhook ? 'green' : 'grey'}>{s.settings.integrations.inbox_webhook ? '연결됨' : '준비 중'}</Badge></div>
              <div className="flex between center"><span>Google Sheets 결제 시트</span><Badge tone={s.settings.integrations.sheets ? 'green' : 'grey'}>{s.settings.integrations.sheets ? '연결됨' : '미연결'}</Badge></div>
              <div className="flex between center"><span>전자차트 (EMR)</span><Badge>추후 지원</Badge></div>
            </div>
            <div className="mt16"><Banner>전자차트 연동은 다음 단계예요. 먼저 링크·코드와 결제 엑셀만으로 채널 성과를 볼 수 있어요.</Banner></div>
          </Card>
        </div>
      </div>
    </div>
  );
}
