import { daysBetween } from '../rules';
import type { ClaimCase } from './types';

export interface CarrierScore {
  carrier: string;
  cases: number;
  claimed: number;
  recovered: number;
  /** recovered / claimed, only over cases in the same currency (workspace currency). */
  recoveryRate: number;
  rejected: number;
  open: number;
  /** Average days from case creation to last update for recovered cases; null when none. */
  avgDaysToRecover: number | null;
}

/** Groups cases by carrier name (case-insensitive). Only amounts in `currency` are summed. */
export function carrierScores(cases: ClaimCase[], currency: string): CarrierScore[] {
  const map = new Map<string, { name: string; list: ClaimCase[] }>();
  for (const c of cases) {
    const name = (c.carrier_name ?? '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const e = map.get(key) ?? { name, list: [] };
    e.list.push(c);
    map.set(key, e);
  }
  const rows: CarrierScore[] = [];
  for (const { name, list } of map.values()) {
    const same = list.filter((c) => c.currency === currency);
    const claimed = same.reduce((s, c) => s + (c.claimed_amount ?? 0), 0);
    const recovered = same.reduce((s, c) => s + (c.recovered_amount ?? 0), 0);
    const done = list.filter((c) => c.status === 'recovered');
    rows.push({
      carrier: name,
      cases: list.length,
      claimed,
      recovered,
      recoveryRate: claimed > 0 ? recovered / claimed : 0,
      rejected: list.filter((c) => c.status === 'rejected').length,
      open: list.filter((c) => !['recovered', 'rejected', 'closed'].includes(c.status)).length,
      avgDaysToRecover: done.length ? Math.round(done.reduce((s, c) => s + daysBetween(c.created_at.slice(0, 10), c.updated_at.slice(0, 10)), 0) / done.length) : null,
    });
  }
  return rows.sort((a, b) => b.cases - a.cases || b.claimed - a.claimed);
}
