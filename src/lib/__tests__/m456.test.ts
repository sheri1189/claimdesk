import { describe, expect, it } from 'vitest';
import { nextChaseStep } from '../chase';
import { casesCsv, csvCell } from '../csv';
import { findDate, parseClaimText } from '../intake';
import { carrierScores } from '../scorecard';
import type { ClaimCase } from '../types';

const base = (o: Partial<ClaimCase>): ClaimCase => ({
  id: '1', organization_id: 'o', reference: 'R1', title: 'T', convention: 'montreal', claim_type: 'damage', status: 'open',
  customer_name: null, carrier_name: 'Acme Air', transport_doc: null, delivery_date: null, expected_delivery_date: null,
  takeover_date: null, aware_date: null, event_date: null, apparent: null, wilful_misconduct: false, weight_kg: null,
  packages: null, cargo_value: null, claimed_amount: 1000, recovered_amount: 0, currency: 'GBP', notice_deadline: null,
  time_bar_date: null, limit_sdr: null, limit_amount: null, notes: null, next_follow_up: null, checklist: {},
  created_by: null, created_at: '2026-11-01T10:00:00Z', updated_at: '2026-11-11T10:00:00Z', ...o,
});

describe('intake parser', () => {
  it('reads dates in several formats', () => {
    expect(findDate('on 2026-12-04')).toBe('2026-12-04');
    expect(findDate('on 04/12/2026')).toBe('2026-12-04');
    expect(findDate('on 4 Dec 2026')).toBe('2026-12-04');
    expect(findDate('on December 4, 2026')).toBe('2026-12-04');
    expect(findDate('no date')).toBeUndefined();
    expect(findDate('31/02/2026')).toBeUndefined();
  });

  it('extracts clear facts and leaves unknowns empty', () => {
    const r = parseClaimText(
      'Subject: Damaged cartons AWB 176-12345675\nCarrier: Acme Airlines\nConsignee: Bright Electronics Ltd\nDelivered on 02/12/2026. 3 cartons crushed, 120 kg.\nWe are claiming £6,200. Invoice value £9,000.',
    );
    expect(r.transport_doc).toBe('176-12345675');
    expect(r.convention).toBe('montreal');
    expect(r.claim_type).toBe('damage');
    expect(r.delivery_date).toBe('2026-12-02');
    expect(r.weight_kg).toBe(120);
    expect(r.packages).toBe(3);
    expect(r.claimed_amount).toBe(6200);
    expect(r.cargo_value).toBe(9000);
    expect(r.carrier_name).toBe('Acme Airlines');
    expect(r.customer_name).toBe('Bright Electronics Ltd');
  });

  it('does not invent a delivery date or amount', () => {
    const r = parseClaimText('Hi, some goods look wrong. Please advise.');
    expect(r.delivery_date).toBeUndefined();
    expect(r.claimed_amount).toBeUndefined();
    expect(r.claim_type).toBeUndefined();
  });
});

describe('chase plan', () => {
  const common = { today: '2026-12-10', createdOn: '2026-12-01', timeBarDate: null, noticeDeadline: null, nextFollowUp: null, letters: [] };
  it('open case → notice', () => {
    expect(nextChaseStep({ ...common, status: 'open' })?.letter).toBe('notice');
  });
  it('closed case → nothing', () => {
    expect(nextChaseStep({ ...common, status: 'closed' })).toBeNull();
  });
  it('time bar within 30 days → extension', () => {
    expect(nextChaseStep({ ...common, status: 'negotiating', timeBarDate: '2026-12-25' })?.letter).toBe('extension');
  });
  it('quiet for 14+ days → chaser', () => {
    const s = nextChaseStep({ ...common, status: 'negotiating', letters: [{ kind: 'claim', date: '2026-11-20' }] });
    expect(s?.letter).toBe('follow_up');
    expect(s?.urgency).toBe('now');
  });
});

describe('scorecard', () => {
  it('groups carriers case-insensitively and ignores other currencies in sums', () => {
    const rows = carrierScores(
      [
        base({ id: 'a', carrier_name: 'Acme Air', recovered_amount: 500 }),
        base({ id: 'b', carrier_name: 'ACME AIR', status: 'recovered', recovered_amount: 1000 }),
        base({ id: 'c', carrier_name: 'Acme Air', currency: 'USD', claimed_amount: 99999 }),
        base({ id: 'd', carrier_name: 'Other', status: 'rejected' }),
      ],
      'GBP',
    );
    const acme = rows.find((r) => r.carrier.toLowerCase() === 'acme air')!;
    expect(acme.cases).toBe(3);
    expect(acme.claimed).toBe(2000);
    expect(acme.recovered).toBe(1500);
    expect(acme.avgDaysToRecover).toBe(10);
    expect(rows.find((r) => r.carrier === 'Other')!.rejected).toBe(1);
  });
});

describe('csv', () => {
  it('quotes and neutralises formulas', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvCell(-5)).toBe('-5');
  });
  it('builds a header and rows', () => {
    const out = casesCsv([base({})]).split('\n');
    expect(out).toHaveLength(2);
    expect(out[0].startsWith('Reference,Title')).toBe(true);
  });
});
