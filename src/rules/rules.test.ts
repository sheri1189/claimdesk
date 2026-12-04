import { describe, expect, it } from 'vitest';
import { addDaysExcludingSundays, addMonths, calculateClaim, nextDeadline } from './index';

const notice = (r: ReturnType<typeof calculateClaim>) => r.deadlines.find((d) => d.kind === 'notice');
const timeBar = (r: ReturnType<typeof calculateClaim>) => r.deadlines.find((d) => d.kind === 'time_bar');

describe('date helpers', () => {
  it('clamps month ends', () => {
    expect(addMonths('2025-01-31', 1)).toBe('2025-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonths('2025-05-31', 9)).toBe('2026-02-28');
  });
  it('skips Sundays', () => {
    // 2025-03-01 is a Saturday; 7 days excluding Sundays (2nd and 9th) -> 2025-03-10
    expect(addDaysExcludingSundays('2025-03-01', 7)).toBe('2025-03-10');
  });
});

describe('Montreal 1999 (air)', () => {
  it('damage: 14-day notice, 2-year time bar, 26 SDR/kg', () => {
    const r = calculateClaim({
      convention: 'montreal',
      claimType: 'damage',
      deliveryDate: '2025-03-10',
      weightKg: 100,
      sdrRate: 1.05,
      currency: 'GBP',
    });
    expect(r.errors).toEqual([]);
    expect(notice(r)?.date).toBe('2025-03-24');
    expect(timeBar(r)?.date).toBe('2027-03-10');
    expect(r.limit.sdr).toBe(2600);
    expect(r.limit.amount).toBe(2730);
  });
  it('delay: 21-day notice', () => {
    const r = calculateClaim({ convention: 'montreal', claimType: 'delay', deliveryDate: '2025-03-10' });
    expect(notice(r)?.date).toBe('2025-03-31');
  });
  it('loss with no arrival uses expected date for time bar', () => {
    const r = calculateClaim({ convention: 'montreal', claimType: 'loss', expectedDeliveryDate: '2025-06-01' });
    expect(notice(r)).toBeUndefined();
    expect(timeBar(r)?.date).toBe('2027-06-01');
  });
});

describe('CMR (road)', () => {
  it('apparent damage: reservation at delivery, 1-year bar, 8.33 SDR/kg', () => {
    const r = calculateClaim({ convention: 'cmr', claimType: 'damage', apparent: true, deliveryDate: '2025-03-01', weightKg: 1000 });
    expect(notice(r)?.date).toBe('2025-03-01');
    expect(timeBar(r)?.date).toBe('2026-03-01');
    expect(r.limit.sdr).toBe(8330);
  });
  it('non-apparent damage: 7 days excluding Sundays', () => {
    const r = calculateClaim({ convention: 'cmr', claimType: 'damage', apparent: false, deliveryDate: '2025-03-01' });
    expect(notice(r)?.date).toBe('2025-03-10');
  });
  it('total loss: 30 days after agreed delivery + 1 year', () => {
    const r = calculateClaim({ convention: 'cmr', claimType: 'loss', expectedDeliveryDate: '2025-01-10' });
    expect(timeBar(r)?.date).toBe('2026-02-09');
  });
  it('total loss without agreed date: 60 days after take-over', () => {
    const r = calculateClaim({ convention: 'cmr', claimType: 'loss', takeoverDate: '2025-01-01' });
    expect(timeBar(r)?.date).toBe('2026-03-02');
  });
  it('wilful misconduct extends to 3 years', () => {
    const r = calculateClaim({ convention: 'cmr', claimType: 'damage', apparent: true, deliveryDate: '2025-03-01', wilfulMisconduct: true });
    expect(timeBar(r)?.date).toBe('2028-03-01');
  });
});

describe('Hague-Visby (sea)', () => {
  it('uses the higher of per-package and per-kg', () => {
    const byPkg = calculateClaim({ convention: 'hague_visby', claimType: 'damage', deliveryDate: '2025-04-01', weightKg: 500, packages: 3 });
    expect(byPkg.limit.sdr).toBe(2000.01);
    const byKg = calculateClaim({ convention: 'hague_visby', claimType: 'damage', deliveryDate: '2025-04-01', weightKg: 5000, packages: 3 });
    expect(byKg.limit.sdr).toBe(10000);
  });
  it('3-day notice when not apparent, 1-year bar', () => {
    const r = calculateClaim({ convention: 'hague_visby', claimType: 'damage', deliveryDate: '2025-04-01' });
    expect(notice(r)?.date).toBe('2025-04-04');
    expect(timeBar(r)?.date).toBe('2026-04-01');
  });
});

describe('BIFA STC', () => {
  it('14-day notice, 9-month bar, lesser of caps', () => {
    const r = calculateClaim({ convention: 'bifa', claimType: 'damage', awareDate: '2025-05-05', eventDate: '2025-05-01', weightKg: 100, sdrRate: 1, cargoValue: 10_000 });
    expect(notice(r)?.date).toBe('2025-05-19');
    expect(timeBar(r)?.date).toBe('2026-02-01');
    expect(r.limit.sdr).toBe(200);
  });
  it('75,000 SDR per transaction cap', () => {
    const r = calculateClaim({ convention: 'bifa', claimType: 'loss', awareDate: '2025-05-05', weightKg: 100_000 });
    expect(r.limit.sdr).toBe(75_000);
  });
  it('cargo value wins when lower', () => {
    const r = calculateClaim({ convention: 'bifa', claimType: 'damage', awareDate: '2025-05-05', weightKg: 1000, sdrRate: 1, cargoValue: 500 });
    expect(r.limit.amount).toBe(500);
  });
});

describe('validation and helpers', () => {
  it('rejects bad dates', () => {
    const r = calculateClaim({ convention: 'montreal', claimType: 'damage', deliveryDate: '2025-02-30' });
    expect(r.errors.length).toBeGreaterThan(0);
  });
  it('nextDeadline picks the earliest upcoming', () => {
    const r = calculateClaim({ convention: 'montreal', claimType: 'damage', deliveryDate: '2025-03-10' });
    expect(nextDeadline(r.deadlines, '2025-03-11')?.date).toBe('2025-03-24');
    expect(nextDeadline(r.deadlines, '2025-04-01')?.kind).toBe('time_bar');
  });
});
