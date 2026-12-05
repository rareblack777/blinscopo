export type PlanInfo = {
  plan_type: 'free' | 'avulso' | 'pro';
  contracts_generated_count: number;
  avulso_credits: number;
  contracts_period_start: string;
  pro_until: string | null;
  is_admin?: boolean;
  vip_courtesy?: boolean;
};

export const FREE_LIMIT = 3;
export const AVULSO_PRICE = 9.99;
export const AVULSO_CREDITS = 1;

/** Count used this month, treating a past period as reset (same rule as the server). */
export function usedThisMonth(p: PlanInfo, now = new Date()): number {
  const start = new Date(p.contracts_period_start + 'T00:00:00Z');
  const sameMonth = start.getUTCFullYear() === now.getUTCFullYear() && start.getUTCMonth() === now.getUTCMonth();
  return sameMonth ? p.contracts_generated_count : 0;
}

/** Pro is active only during the paid period; data remains untouched after it ends. */
export function isPro(p: PlanInfo | null | undefined, now = new Date()) {
  if (p?.is_admin || p?.vip_courtesy) return true;
  if (p?.plan_type !== 'pro' || !p.pro_until) return false;
  const until = new Date(p.pro_until);
  return !Number.isNaN(until.getTime()) && until.getTime() > now.getTime();
}

/** Free-tier rules apply when Pro expired and no Avulso credits remain. */
export function hasWatermark(p: PlanInfo | null | undefined, now = new Date()) {
  if (!p) return true;
  return !isPro(p, now) && p.avulso_credits <= 0 && usedThisMonth(p, now) >= 1;
}

export function canUseAI(p: PlanInfo | null | undefined, now = new Date()) {
  return !!p && canGenerate(p, now) && !hasWatermark(p, now);
}

export function canGenerate(p: PlanInfo | null | undefined, now = new Date()) {
  if (!p) return false;
  if (isPro(p, now) || p.avulso_credits > 0) return true;
  return usedThisMonth(p, now) < FREE_LIMIT;
}
