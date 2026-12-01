export type PlanInfo = {
  plan_type: 'free' | 'avulso' | 'pro';
  contracts_generated_count: number;
  avulso_credits: number;
  contracts_period_start: string;
};

export const FREE_LIMIT = 2;

/** Count used this month, treating a past period as reset (same rule as the server). */
export function usedThisMonth(p: PlanInfo, now = new Date()): number {
  const start = new Date(p.contracts_period_start + 'T00:00:00');
  const sameMonth = start.getFullYear() === now.getFullYear() && start.getMonth() === now.getMonth();
  return sameMonth ? p.contracts_generated_count : 0;
}

export function isPro(p: PlanInfo | null | undefined) {
  return p?.plan_type === 'pro';
}

/** Free-tier rules apply when not Pro and no avulso credits remain. */
export function hasWatermark(p: PlanInfo | null | undefined) {
  if (!p) return true;
  return !isPro(p) && p.avulso_credits <= 0;
}

export function canGenerate(p: PlanInfo | null | undefined, now = new Date()) {
  if (!p) return true;
  if (isPro(p) || p.avulso_credits > 0) return true;
  return usedThisMonth(p, now) < FREE_LIMIT;
}
