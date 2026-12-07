import type { ClaimCase } from './types';

/** RFC 4180 style quoting, plus a leading quote on cells that spreadsheets would run as formulas. */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: unknown[][]): string {
  return rows.map((r) => r.map(csvCell).join(',')).join('\n');
}

export function casesCsv(cases: ClaimCase[]): string {
  const head = ['Reference', 'Title', 'Status', 'Regime', 'Type', 'Customer', 'Carrier', 'Transport doc', 'Currency', 'Claimed', 'Recovered', 'Notice deadline', 'Time bar', 'Next follow-up', 'Created'];
  const body = cases.map((c) => [
    c.reference, c.title, c.status, c.convention, c.claim_type, c.customer_name, c.carrier_name, c.transport_doc,
    c.currency, c.claimed_amount, c.recovered_amount, c.notice_deadline, c.time_bar_date, c.next_follow_up, c.created_at.slice(0, 10),
  ]);
  return toCsv([head, ...body]);
}
