import type { Colors } from '../theme';
import { daysBetween, type Convention } from '../rules';
import { CLOSED_STATUSES, MODE_LABEL, modeColor, statusMeta, STATUS_ORDER } from './meta';
import type { ClaimCase } from './types';

/** Next date that matters for a case: notice (if still open and ahead), else time bar. */
export function urgentDate(c: ClaimCase, today: string): { label: string; date: string | null } {
  if (c.notice_deadline && c.notice_deadline >= today && c.status === 'open') return { label: 'Notice', date: c.notice_deadline };
  return { label: 'Time bar', date: c.time_bar_date };
}

/** 0..1 share of the time-bar window already used (created → time bar). */
export function timeUsed(c: ClaimCase, today: string): number {
  if (!c.time_bar_date) return 0;
  const start = c.delivery_date ?? c.event_date ?? c.created_at.slice(0, 10);
  const total = daysBetween(start, c.time_bar_date);
  if (total <= 0) return 1;
  return Math.max(0, Math.min(1, daysBetween(start, today) / total));
}

export function buildStats(cases: ClaimCase[], today: string, c: Colors) {
  const active = cases.filter((x) => !CLOSED_STATUSES.has(x.status));
  const claimed = cases.reduce((s, x) => s + (x.claimed_amount ?? 0), 0);
  const recovered = cases.reduce((s, x) => s + (x.recovered_amount ?? 0), 0);
  const exposure = active.reduce((s, x) => s + (x.claimed_amount ?? 0), 0);

  const buckets = { overdue: 0, week: 0, month: 0, quarter: 0, later: 0 };
  for (const x of active) {
    const d = urgentDate(x, today).date;
    if (!d) continue;
    const n = daysBetween(today, d);
    if (n < 0) buckets.overdue++;
    else if (n <= 7) buckets.week++;
    else if (n <= 30) buckets.month++;
    else if (n <= 90) buckets.quarter++;
    else buckets.later++;
  }

  const byStatus = STATUS_ORDER.map((s) => ({ label: statusMeta(s, c).label, value: cases.filter((x) => x.status === s).length, color: statusMeta(s, c).color })).filter(
    (d) => d.value > 0,
  );

  const byMode = (['montreal', 'cmr', 'hague_visby', 'bifa'] as Convention[])
    .map((m) => ({ label: MODE_LABEL[m], value: cases.filter((x) => x.convention === m).length, color: modeColor(m, c) }))
    .filter((d) => d.value > 0);

  const claimedByMode = (['montreal', 'cmr', 'hague_visby', 'bifa'] as Convention[])
    .map((m) => ({ label: MODE_LABEL[m], value: cases.filter((x) => x.convention === m).reduce((s, x) => s + (x.claimed_amount ?? 0), 0), color: modeColor(m, c) }))
    .filter((d) => d.value > 0);

  // Last 6 months by case creation month
  const months: { key: string; label: string }[] = [];
  const now = new Date(today + 'T00:00:00Z');
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    months.push({ key: d.toISOString().slice(0, 7), label: d.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' }) });
  }
  const claimedSeries = months.map((m) => cases.filter((x) => x.created_at.slice(0, 7) === m.key).reduce((s, x) => s + (x.claimed_amount ?? 0), 0));
  const recoveredSeries = months.map((m) => cases.filter((x) => x.created_at.slice(0, 7) === m.key).reduce((s, x) => s + (x.recovered_amount ?? 0), 0));

  const urgent = [...active]
    .map((x) => ({ x, d: urgentDate(x, today) }))
    .filter((u) => u.d.date)
    .sort((a, b) => (a.d.date as string).localeCompare(b.d.date as string))
    .slice(0, 3);

  return {
    total: cases.length,
    active: active.length,
    claimed,
    recovered,
    exposure,
    recoveryRate: claimed > 0 ? recovered / claimed : 0,
    dueSoon: buckets.overdue + buckets.week,
    deadlineBuckets: [
      { label: 'Overdue', value: buckets.overdue, color: c.danger },
      { label: '≤7d', value: buckets.week, color: c.warning },
      { label: '8–30d', value: buckets.month, color: c.violet },
      { label: '31–90d', value: buckets.quarter, color: c.primary },
      { label: '90d+', value: buckets.later, color: c.accent },
    ],
    byStatus,
    byMode,
    claimedByMode,
    months: months.map((m) => m.label),
    claimedSeries,
    recoveredSeries,
    urgent,
  };
}
