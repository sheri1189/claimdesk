import type { Colors } from '../theme';
import type { Convention } from '../rules';
import type { CaseStatus } from './types';

export const CLOSED_STATUSES = new Set<CaseStatus>(['recovered', 'rejected', 'closed']);

export function statusMeta(status: CaseStatus, c: Colors) {
  const map: Record<CaseStatus, { label: string; color: string; soft: string; icon: string }> = {
    open: { label: 'Open', color: c.primary, soft: c.primarySoft, icon: 'radio-button-on' },
    notified: { label: 'Carrier notified', color: c.violet, soft: c.violetSoft, icon: 'mail-unread-outline' },
    claim_submitted: { label: 'Claim submitted', color: c.accent, soft: c.accentSoft, icon: 'paper-plane-outline' },
    negotiating: { label: 'Negotiating', color: c.warning, soft: c.warningSoft, icon: 'chatbubbles-outline' },
    recovered: { label: 'Recovered', color: c.success, soft: c.successSoft, icon: 'checkmark-circle-outline' },
    rejected: { label: 'Rejected', color: c.danger, soft: c.dangerSoft, icon: 'close-circle-outline' },
    closed: { label: 'Closed', color: c.muted, soft: c.cardAlt, icon: 'archive-outline' },
  };
  return map[status];
}

export const STATUS_ORDER: CaseStatus[] = ['open', 'notified', 'claim_submitted', 'negotiating', 'recovered', 'rejected', 'closed'];

/** MaterialCommunityIcons names */
export const MODE_ICON: Record<Convention, string> = {
  montreal: 'airplane',
  cmr: 'truck-fast',
  hague_visby: 'ferry',
  bifa: 'file-document-outline',
};

export const MODE_LABEL: Record<Convention, string> = {
  montreal: 'Air',
  cmr: 'Road',
  hague_visby: 'Sea',
  bifa: 'BIFA',
};

export function modeColor(conv: Convention, c: Colors) {
  return { montreal: c.primary, cmr: c.warning, hague_visby: c.accent, bifa: c.violet }[conv];
}

export function money(amount: number | null | undefined, currency: string, compact = false) {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return '—';
  if (compact && Math.abs(amount) >= 1000) {
    const v = amount >= 1_000_000 ? `${(amount / 1_000_000).toFixed(1)}m` : `${(amount / 1000).toFixed(1)}k`;
    return `${symbol(currency)}${v.replace('.0', '')}`;
  }
  return `${symbol(currency)}${amount.toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function symbol(cur: string) {
  return ({ GBP: '£', EUR: '€', USD: '$' } as Record<string, string>)[cur] ?? `${cur} `;
}
