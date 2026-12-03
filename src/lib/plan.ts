export type PlanInfo = {
  plan_type: 'free' | 'avulso' | 'pro';
  contracts_generated_count: number;
  avulso_credits: number;
  contracts_period_start: string;
  pro_until: string | null;
};

export const FREE_LIMIT = 2;

/** Count used this month, treating a past period as reset (same rule as the server). */
export function usedThisMonth(p: PlanInfo, now = new Date()): number {
  const start = new Date(p.contracts_period_start + 'T00:00:00');
  const sameMonth = start.getFullYear() === now.getFullYear() && start.getMonth() === now.getMonth();
  return sameMonth ? p.contracts_generated_count : 0;
}

/** Pro is active only during the paid period; data remains untouched after it ends. */
export function isPro(p: PlanInfo | null | undefined, now = new Date()) {
  if (p?.plan_type !== 'pro' || !p.pro_until) return false;
  const until = new Date(p.pro_until);
  return !Number.isNaN(until.getTime()) && until.getTime() > now.getTime();
}

/** Free-tier rules apply when Pro expired and no Avulso credits remain. */
export function hasWatermark(p: PlanInfo | null | undefined, now = new Date()) {
  if (!p) return true;
  return !isPro(p, now) && p.avulso_credits <= 0;
}

export function canGenerate(p: PlanInfo | null | undefined, now = new Date()) {
  if (!p) return true;
  if (isPro(p, now) || p.avulso_credits > 0) return true;
  return usedThisMonth(p, now) < FREE_LIMIT;
}
