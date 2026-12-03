import { describe, it, expect } from 'vitest';
import { canGenerate, hasWatermark, isPro, type PlanInfo } from './plan';

const now = new Date('2026-12-15T12:00:00Z');
const base: PlanInfo = {
  plan_type: 'free',
  contracts_generated_count: 0,
  avulso_credits: 0,
  contracts_period_start: '2026-12-01',
  pro_until: null,
};

describe('plan rules', () => {
  it('free allows 2 per month and blocks the 3rd', () => {
    expect(canGenerate({ ...base, contracts_generated_count: 1 }, now)).toBe(true);
    expect(canGenerate({ ...base, contracts_generated_count: 2 }, now)).toBe(false);
  });

  it('free count resets in a new month', () => {
    expect(canGenerate({ ...base, contracts_generated_count: 2, contracts_period_start: '2026-11-01' }, now)).toBe(true);
  });

  it('free has watermark', () => expect(hasWatermark(base, now)).toBe(true));

  it('avulso with credits: no watermark, allowed after the free limit', () => {
    const p = { ...base, plan_type: 'avulso' as const, avulso_credits: 1, contracts_generated_count: 2 };
    expect(hasWatermark(p, now)).toBe(false);
    expect(canGenerate(p, now)).toBe(true);
  });

  it('avulso without credits falls back to free', () => {
    const p = { ...base, plan_type: 'avulso' as const, contracts_generated_count: 2 };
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
    const p = { ...base, plan_type: 'pro' as const, pro_until: '2026-12-14T12:00:00Z', contracts_generated_count: 2 };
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
});
