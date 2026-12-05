import { describe, it, expect } from 'vitest';
import { canGenerate, hasWatermark, isPro, canUseAI, AVULSO_PRICE, AVULSO_CREDITS, type PlanInfo } from './plan';

const now = new Date('2026-12-15T12:00:00Z');
const base: PlanInfo = {
  plan_type: 'free',
  contracts_generated_count: 0,
  avulso_credits: 0,
  contracts_period_start: '2026-12-01',
  pro_until: null,
};

describe('plan rules', () => {
  it('free allows 1 complete and 2 basic contracts and blocks the 4th', () => {
    expect(canGenerate({ ...base, contracts_generated_count: 1 }, now)).toBe(true);
    expect(canGenerate({ ...base, contracts_generated_count: 3 }, now)).toBe(false);
  });

  it('free count resets in a new month', () => {
    expect(canGenerate({ ...base, contracts_generated_count: 2, contracts_period_start: '2026-11-01' }, now)).toBe(true);
  });

  it('first monthly free contract has no watermark and includes AI', () => { expect(hasWatermark(base, now)).toBe(false); expect(canUseAI(base, now)).toBe(true); });

  it('second and third monthly free contracts have watermark and no AI', () => { for (const count of [1, 2]) { const p = { ...base, contracts_generated_count: count }; expect(canGenerate(p, now)).toBe(true); expect(hasWatermark(p, now)).toBe(true); expect(canUseAI(p, now)).toBe(false); } });

  it('avulso with credits: no watermark, allowed after the free limit', () => {
    const p = { ...base, plan_type: 'avulso' as const, avulso_credits: 1, contracts_generated_count: 2 };
    expect(hasWatermark(p, now)).toBe(false);
    expect(canGenerate(p, now)).toBe(true);
  });

  it('avulso without credits falls back to free', () => {
    const p = { ...base, plan_type: 'avulso' as const, contracts_generated_count: 3 };
    expect(hasWatermark(p, now)).toBe(true);
    expect(canGenerate(p, now)).toBe(false);
  });

  it('active pro is unlimited without watermark', () => {
    const p = { ...base, plan_type: 'pro' as const, pro_until: '2027-01-15T12:00:00Z', contracts_generated_count: 99 };
    expect(isPro(p, now)).toBe(true);
    expect(hasWatermark(p, now)).toBe(false);
    expect(canGenerate(p, now)).toBe(true);
  });

  it('expired pro returns to the free limit without deleting anything', () => {
    const p = { ...base, plan_type: 'pro' as const, pro_until: '2026-12-14T12:00:00Z', contracts_generated_count: 3 };
    expect(isPro(p, now)).toBe(false);
    expect(hasWatermark(p, now)).toBe(true);
    expect(canGenerate(p, now)).toBe(false);
  });

  it('expired pro uses an available avulso credit before the free quota', () => {
    const p = { ...base, plan_type: 'pro' as const, pro_until: '2026-12-14T12:00:00Z', avulso_credits: 1, contracts_generated_count: 2 };
    expect(isPro(p, now)).toBe(false);
    expect(hasWatermark(p, now)).toBe(false);
    expect(canGenerate(p, now)).toBe(true);
  });

  it('pro without a paid period is not active', () => {
    expect(isPro({ ...base, plan_type: 'pro' }, now)).toBe(false);
  });
  it('admin is unlimited, without watermark, regardless of paid expiry or credits', () => {
    const p = { ...base, is_admin: true, contracts_generated_count: 999, avulso_credits: 0 };
    expect(isPro(p, now)).toBe(true); expect(canGenerate(p, now)).toBe(true); expect(hasWatermark(p, now)).toBe(false); expect(canUseAI(p, now)).toBe(true);
  });
  it('courtesy grants Pro without granting admin, and removal preserves paid access', () => {
    const p = { ...base, vip_courtesy: true, contracts_generated_count: 999 };
    expect(isPro(p, now)).toBe(true); expect(p.is_admin).toBeUndefined();
    expect(canGenerate({ ...p, vip_courtesy: false }, now)).toBe(false);
    expect(isPro({ ...p, vip_courtesy: false, plan_type: 'pro', pro_until: '2027-01-15T12:00:00Z' }, now)).toBe(true);
  });
  it('Avulso costs 9.99 for one non-expiring credit', () => {
    expect(AVULSO_PRICE).toBe(9.99); expect(AVULSO_CREDITS).toBe(1);
    expect(canGenerate({ ...base, avulso_credits: 1, contracts_generated_count: 999 }, new Date('2030-12-15T12:00:00Z'))).toBe(true);
  });
  it('plan cannot generate while entitlement is unavailable', () => expect(canGenerate(null, now)).toBe(false));
});
