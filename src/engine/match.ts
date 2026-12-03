// 조건 평가 (환자 그룹 · 캠페인 대상 · 실험 타겟팅 공통)
import type { Condition } from '../data/types';
import { compareVersion } from '../lib/util';

export function matchCondition(ctx: Record<string, unknown>, c: Condition): boolean {
  const raw = ctx[c.attr];
  const v = raw === undefined || raw === null ? '' : String(raw);
  switch (c.op) {
    case 'in': return c.values.includes(v);
    case 'not_in': return !c.values.includes(v);
    case 'contains': return c.values.some((x) => v.toLowerCase().includes(x.toLowerCase()));
    case 'gte': return raw !== undefined && raw !== null && Number(raw) >= Number(c.values[0]);
    case 'lte': return raw !== undefined && raw !== null && Number(raw) <= Number(c.values[0]);
    case 'is_true': return raw === true || v === 'true';
    case 'is_false': return !(raw === true || v === 'true');
    case 'ver_gte': return v !== '' && compareVersion(v, c.values[0] || '0') >= 0;
    case 'ver_lte': return v !== '' && compareVersion(v, c.values[0] || '0') <= 0;
  }
  return false;
}
export const matchAll = (ctx: Record<string, unknown>, conds: Condition[]) => conds.every((c) => matchCondition(ctx, c));
