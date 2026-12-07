import { addDays, daysBetween } from '../rules';
import type { LetterKind } from './workflow';

export interface ChaseInput {
  status: string;
  today: string;
  createdOn: string;
  timeBarDate: string | null;
  noticeDeadline: string | null;
  nextFollowUp: string | null;
  /** Dates (YYYY-MM-DD) of letters already saved, with their kind. */
  letters: { kind: LetterKind; date: string }[];
}

export interface ChaseStep {
  title: string;
  reason: string;
  letter: LetterKind | null;
  /** Suggested follow-up date after doing this step. */
  followUpOn: string;
  urgency: 'now' | 'soon' | 'later';
}

const CLOSED = new Set(['recovered', 'rejected', 'closed']);

/**
 * Suggests the next chase step. These are practical defaults (7 / 14 day rhythm),
 * not legal rules; the user decides.
 */
export function nextChaseStep(i: ChaseInput): ChaseStep | null {
  if (CLOSED.has(i.status)) return null;
  const has = (k: LetterKind) => i.letters.filter((l) => l.kind === k);
  const lastLetterDate = i.letters.map((l) => l.date).sort().pop() ?? null;
  const sinceLast = lastLetterDate ? daysBetween(lastLetterDate, i.today) : daysBetween(i.createdOn, i.today);
  const barDays = i.timeBarDate ? daysBetween(i.today, i.timeBarDate) : null;

  if (barDays !== null && barDays <= 30 && barDays >= 0 && i.status !== 'claim_submitted' && has('extension').length === 0) {
    return {
      title: 'Ask the carrier to extend the time bar',
      reason: `The time bar is ${barDays} day${barDays === 1 ? '' : 's'} away. Get a written extension or start proceedings in time.`,
      letter: 'extension',
      followUpOn: addDays(i.today, Math.min(7, Math.max(1, barDays - 1))),
      urgency: barDays <= 7 ? 'now' : 'soon',
    };
  }

  if (i.status === 'open') {
    return {
      title: 'Send the notice of claim',
      reason: i.noticeDeadline ? `Notice deadline: ${i.noticeDeadline}. Keep proof of the date you sent it.` : 'Put the carrier on written notice first.',
      letter: has('notice').length ? null : 'notice',
      followUpOn: addDays(i.today, 3),
      urgency: 'now',
    };
  }

  if (i.status === 'notified') {
    return {
      title: 'Send the formal claim with documents',
      reason: 'The carrier has been notified. Attach the claim pack.',
      letter: has('claim').length ? null : 'claim',
      followUpOn: addDays(i.today, 7),
      urgency: sinceLast >= 7 ? 'now' : 'soon',
    };
  }

  // claim_submitted / negotiating
  if (sinceLast >= 14 || (i.nextFollowUp && i.nextFollowUp <= i.today)) {
    return {
      title: has('follow_up').length ? 'Send a second chaser' : 'Send a follow-up chaser',
      reason: `${sinceLast} days since the last letter. Ask for a response within 7 days.`,
      letter: 'follow_up',
      followUpOn: addDays(i.today, 7),
      urgency: 'now',
    };
  }
  return {
    title: 'Wait, then chase',
    reason: `Last contact ${sinceLast} day${sinceLast === 1 ? '' : 's'} ago. Next chaser is due around day 14.`,
    letter: null,
    followUpOn: addDays(i.today, Math.max(1, 14 - sinceLast)),
    urgency: 'later',
  };
}
