// ClaimDesk rules engine — pure TypeScript, no React / Supabase imports,
// so the same file can be reused by the Next.js web app later.
//
// IMPORTANT: this is decision support, not legal advice. Every rule carries
// its source so the user can verify it against the actual contract terms.

import {
  addDays,
  addDaysExcludingSundays,
  addMonths,
  addYears,
  isValidISODate,
} from './dates';
import type {
  ClaimInput,
  ClaimResult,
  ClaimType,
  Convention,
  Deadline,
  LiabilityLimit,
} from './types';

export * from './types';
export * from './dates';

export const RULES_VERSION = '2026-12-04';

export const CONVENTIONS: Record<Convention, { name: string; mode: string; short: string }> = {
  montreal: { name: 'Montreal Convention 1999', mode: 'Air', short: 'MC99' },
  cmr: { name: 'CMR Convention', mode: 'Road', short: 'CMR' },
  hague_visby: { name: 'Hague-Visby Rules', mode: 'Sea', short: 'HVR' },
  bifa: { name: 'BIFA STC 2021', mode: 'Forwarder terms', short: 'BIFA' },
};

/** Limits in SDR. Montreal value effective 28 Dec 2024 (ICAO 2024 review). */
export const LIMITS = {
  montrealPerKg: 26,
  cmrPerKg: 8.33,
  hvPerKg: 2,
  hvPerPackage: 666.67,
  bifaPerKg: 2,
  bifaPerTransaction: 75_000,
} as const;

const SRC = {
  montrealNotice: 'Montreal Convention 1999, Art. 31',
  montrealTimeBar: 'Montreal Convention 1999, Art. 35',
  montrealLimit: 'Montreal Convention 1999, Art. 22(3), revised limit effective 28 Dec 2024 (ICAO)',
  cmrNotice: 'CMR, Art. 30',
  cmrTimeBar: 'CMR, Art. 32',
  cmrLimit: 'CMR, Art. 23(3)',
  hvNotice: 'Hague-Visby Rules, Art. III r.6',
  hvTimeBar: 'Hague-Visby Rules, Art. III r.6',
  hvLimit: 'Hague-Visby Rules, Art. IV r.5(a)',
  bifaNotice: 'BIFA STC 2021, Cl. 27 — verify against your own copy',
  bifaTimeBar: 'BIFA STC 2021, Cl. 27 — verify against your own copy',
  bifaLimit: 'BIFA STC 2021, Cl. 26 — verify against your own copy',
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function positive(n: number | undefined): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n > 0;
}

function toMoney(sdr: number | null, input: ClaimInput): Pick<LiabilityLimit, 'amount' | 'currency'> {
  if (sdr === null || !positive(input.sdrRate)) return { amount: null, currency: input.currency ?? null };
  return { amount: round2(sdr * input.sdrRate), currency: input.currency ?? null };
}

/** The date the time bar runs from when goods were delivered, or should have been. */
function arrivalOrExpected(input: ClaimInput): string | undefined {
  if (isValidISODate(input.deliveryDate)) return input.deliveryDate;
  if (isValidISODate(input.expectedDeliveryDate)) return input.expectedDeliveryDate;
  return undefined;
}

function validate(input: ClaimInput, errors: string[]) {
  const dateFields: (keyof ClaimInput)[] = [
    'deliveryDate',
    'expectedDeliveryDate',
    'takeoverDate',
    'awareDate',
    'eventDate',
  ];
  for (const f of dateFields) {
    const v = input[f];
    if (typeof v === 'string' && v.length > 0 && !isValidISODate(v)) {
      errors.push(`${f} must be a valid date in YYYY-MM-DD format.`);
    }
  }
  if (input.weightKg !== undefined && !(input.weightKg >= 0)) errors.push('Weight must be 0 or more.');
  if (input.packages !== undefined && !(input.packages >= 0)) errors.push('Packages must be 0 or more.');
  if (input.sdrRate !== undefined && !(input.sdrRate > 0)) errors.push('SDR rate must be more than 0.');
}

// ---------------------------------------------------------------- Montreal (air)
function montreal(input: ClaimInput, warnings: string[]): { deadlines: Deadline[]; limit: LiabilityLimit } {
  const deadlines: Deadline[] = [];
  const t = input.claimType;

  if (t === 'damage') {
    deadlines.push({
      kind: 'notice',
      label: 'Written complaint to carrier',
      date: isValidISODate(input.deliveryDate) ? addDays(input.deliveryDate, 14) : null,
      rule: 'Within 14 days from the date of receipt of the cargo.',
      source: SRC.montrealNotice,
    });
  } else if (t === 'delay') {
    deadlines.push({
      kind: 'notice',
      label: 'Written complaint to carrier',
      date: isValidISODate(input.deliveryDate) ? addDays(input.deliveryDate, 21) : null,
      rule: 'Within 21 days from the date the cargo was placed at the consignee’s disposal.',
      source: SRC.montrealNotice,
    });
  } else {
    warnings.push(
      'Art. 31 sets no fixed complaint period for total loss, but notify the carrier in writing as early as possible and check the air waybill conditions.',
    );
  }

  const base = arrivalOrExpected(input);
  deadlines.push({
    kind: 'time_bar',
    label: 'Start court action (time bar)',
    date: base ? addYears(base, 2) : null,
    rule: '2 years from arrival at destination, or from the date the aircraft ought to have arrived, or the date carriage stopped.',
    source: SRC.montrealTimeBar,
  });

  const sdr = positive(input.weightKg) ? round2(input.weightKg * LIMITS.montrealPerKg) : null;
  return {
    deadlines,
    limit: {
      sdr,
      ...toMoney(sdr, input),
      basis: `${LIMITS.montrealPerKg} SDR per kg of the cargo concerned (unless a higher value was declared).`,
      source: SRC.montrealLimit,
    },
  };
}

// ---------------------------------------------------------------- CMR (road)
function cmr(input: ClaimInput, warnings: string[]): { deadlines: Deadline[]; limit: LiabilityLimit } {
  const deadlines: Deadline[] = [];
  const t = input.claimType;

  if (t === 'delay') {
    deadlines.push({
      kind: 'notice',
      label: 'Written reservation for delay',
      date: isValidISODate(input.deliveryDate) ? addDays(input.deliveryDate, 21) : null,
      rule: 'Within 21 days from the time the goods were placed at the consignee’s disposal. No compensation for delay without it.',
      source: SRC.cmrNotice,
    });
  } else if (input.apparent) {
    deadlines.push({
      kind: 'notice',
      label: 'Reservation at delivery',
      date: isValidISODate(input.deliveryDate) ? input.deliveryDate : null,
      rule: 'Apparent loss or damage: reservations must be made at the time of delivery.',
      source: SRC.cmrNotice,
    });
  } else {
    deadlines.push({
      kind: 'notice',
      label: 'Written reservation (non-apparent)',
      date: isValidISODate(input.deliveryDate) ? addDaysExcludingSundays(input.deliveryDate, 7) : null,
      rule: 'Non-apparent loss or damage: in writing within 7 days of delivery, Sundays and public holidays excepted.',
      source: SRC.cmrNotice,
    });
    warnings.push('CMR also excludes public holidays from the 7 days. Public holidays are not deducted here — the real date may be later.');
  }

  let timeBarBase: string | undefined;
  let timeBarRule: string;
  if (t === 'loss' && !isValidISODate(input.deliveryDate)) {
    // Total loss: Art. 32(1)(b)
    if (isValidISODate(input.expectedDeliveryDate)) {
      timeBarBase = addDays(input.expectedDeliveryDate, 30);
      timeBarRule = 'Total loss: period starts on the 30th day after the agreed time limit for delivery.';
    } else if (isValidISODate(input.takeoverDate)) {
      timeBarBase = addDays(input.takeoverDate, 60);
      timeBarRule = 'Total loss, no agreed time limit: period starts on the 60th day after the carrier took over the goods.';
    } else {
      timeBarRule = 'Total loss: enter the agreed delivery date or the take-over date to calculate.';
    }
  } else {
    timeBarBase = isValidISODate(input.deliveryDate) ? input.deliveryDate : undefined;
    timeBarRule = 'Partial loss, damage or delay: period runs from the date of delivery.';
  }

  const years = input.wilfulMisconduct ? 3 : 1;
  deadlines.push({
    kind: 'time_bar',
    label: `Start court action (time bar, ${years} year${years > 1 ? 's' : ''})`,
    date: timeBarBase ? addYears(timeBarBase, years) : null,
    rule: `${timeBarRule} ${years === 3 ? '3 years because wilful misconduct is alleged.' : '1 year (3 years for wilful misconduct).'} A written claim suspends the period until the carrier rejects it.`,
    source: SRC.cmrTimeBar,
  });

  const sdr = positive(input.weightKg) ? round2(input.weightKg * LIMITS.cmrPerKg) : null;
  if (t === 'delay') {
    warnings.push('For delay, CMR Art. 23(5) caps compensation at the carriage charges. The per-kg figure below is the loss/damage cap.');
  }
  return {
    deadlines,
    limit: {
      sdr,
      ...toMoney(sdr, input),
      basis: `${LIMITS.cmrPerKg} SDR per kg of gross weight short or damaged.`,
      source: SRC.cmrLimit,
    },
  };
}

// ---------------------------------------------------------------- Hague-Visby (sea)
function hagueVisby(input: ClaimInput, warnings: string[]): { deadlines: Deadline[]; limit: LiabilityLimit } {
  const deadlines: Deadline[] = [];

  if (input.claimType === 'delay') {
    warnings.push('Hague-Visby Rules have no specific delay regime. Check the bill of lading terms.');
  }

  if (input.apparent) {
    deadlines.push({
      kind: 'notice',
      label: 'Written notice at removal',
      date: isValidISODate(input.deliveryDate) ? input.deliveryDate : null,
      rule: 'Apparent loss or damage: notice before or at the time of removal of the goods.',
      source: SRC.hvNotice,
    });
  } else {
    deadlines.push({
      kind: 'notice',
      label: 'Written notice (not apparent)',
      date: isValidISODate(input.deliveryDate) ? addDays(input.deliveryDate, 3) : null,
      rule: 'Loss or damage not apparent: notice within 3 days of delivery.',
      source: SRC.hvNotice,
    });
  }
  warnings.push('Missing the Hague-Visby notice does not bar the claim, but it shifts the burden of proof onto you.');

  const base = arrivalOrExpected(input);
  deadlines.push({
    kind: 'time_bar',
    label: 'Start court action (time bar)',
    date: base ? addYears(base, 1) : null,
    rule: 'Suit within 1 year of delivery, or of the date the goods should have been delivered (can be extended by agreement).',
    source: SRC.hvTimeBar,
  });

  const byKg = positive(input.weightKg) ? input.weightKg * LIMITS.hvPerKg : 0;
  const byPkg = positive(input.packages) ? input.packages * LIMITS.hvPerPackage : 0;
  const sdr = byKg > 0 || byPkg > 0 ? round2(Math.max(byKg, byPkg)) : null;
  const which = sdr === null ? '' : byPkg >= byKg ? ' Per-package figure applies.' : ' Per-kg figure applies.';
  return {
    deadlines,
    limit: {
      sdr,
      ...toMoney(sdr, input),
      basis: `Higher of ${LIMITS.hvPerPackage} SDR per package/unit or ${LIMITS.hvPerKg} SDR per kg gross weight.${which}`,
      source: SRC.hvLimit,
    },
  };
}

// ---------------------------------------------------------------- BIFA STC (UK forwarder terms)
function bifa(input: ClaimInput, warnings: string[]): { deadlines: Deadline[]; limit: LiabilityLimit } {
  const deadlines: Deadline[] = [];

  deadlines.push({
    kind: 'notice',
    label: 'Notify the forwarder in writing',
    date: isValidISODate(input.awareDate) ? addDays(input.awareDate, 14) : null,
    rule: 'Within 14 days of the date the customer became, or should reasonably have become, aware of the event.',
    source: SRC.bifaNotice,
  });

  const base = isValidISODate(input.eventDate) ? input.eventDate : isValidISODate(input.awareDate) ? input.awareDate : undefined;
  if (!isValidISODate(input.eventDate) && base) {
    warnings.push('Time bar counted from the awareness date because no event date was entered. It legally runs from the event date.');
  }
  deadlines.push({
    kind: 'time_bar',
    label: 'Start legal proceedings (time bar)',
    date: base ? addMonths(base, 9) : null,
    rule: 'Within 9 months of the date of the event or occurrence alleged to give rise to the claim.',
    source: SRC.bifaTimeBar,
  });

  if (input.claimType === 'delay') {
    warnings.push('BIFA STC treat delay differently from loss or damage. Check your STC copy for the delay cap.');
  }

  const candidates: number[] = [];
  if (positive(input.weightKg)) candidates.push(input.weightKg * LIMITS.bifaPerKg);
  candidates.push(LIMITS.bifaPerTransaction);
  let sdr: number | null = positive(input.weightKg) ? round2(Math.min(...candidates)) : null;

  const money = toMoney(sdr, input);
  if (money.amount !== null && positive(input.cargoValue) && input.cargoValue < money.amount) {
    // Value of goods is lower than the SDR caps: value wins.
    money.amount = round2(input.cargoValue);
    sdr = positive(input.sdrRate) ? round2(input.cargoValue / input.sdrRate) : sdr;
    warnings.push('The cargo value is lower than the SDR cap, so the value of the goods is the limit.');
  }
  warnings.push('BIFA STC are contract terms. Confirm the forwarder actually traded on them, and which edition.');

  return {
    deadlines,
    limit: {
      sdr,
      ...money,
      basis: `Lesser of the value of the goods, ${LIMITS.bifaPerKg} SDR per kg gross weight, or ${LIMITS.bifaPerTransaction.toLocaleString('en-GB')} SDR per transaction.`,
      source: SRC.bifaLimit,
    },
  };
}

export function calculateClaim(input: ClaimInput): ClaimResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  validate(input, errors);

  const handlers = { montreal, cmr, hague_visby: hagueVisby, bifa };
  const handler = handlers[input.convention];
  if (!handler) {
    return {
      conventionName: 'Unknown',
      deadlines: [],
      limit: { sdr: null, amount: null, currency: null, basis: '', source: '' },
      warnings,
      errors: [...errors, `Unknown convention: ${String(input.convention)}`],
    };
  }

  const { deadlines, limit } = handler(input, warnings);
  if (!positive(input.sdrRate)) {
    warnings.push('Enter the SDR rate (from the IMF website) to see the limit in your currency.');
  }
  return { conventionName: CONVENTIONS[input.convention].name, deadlines, limit, warnings, errors };
}

/** Which input fields the UI should show for a convention + claim type. */
export function requiredFields(convention: Convention, claimType: ClaimType) {
  return {
    deliveryDate: convention !== 'bifa',
    expectedDeliveryDate: convention !== 'bifa' && (claimType === 'loss' || claimType === 'delay'),
    takeoverDate: convention === 'cmr' && claimType === 'loss',
    awareDate: convention === 'bifa',
    eventDate: convention === 'bifa',
    apparent: (convention === 'cmr' || convention === 'hague_visby') && claimType !== 'delay',
    wilfulMisconduct: convention === 'cmr',
    packages: convention === 'hague_visby',
    cargoValue: convention === 'bifa',
  };
}

/** Earliest upcoming date among deadlines (for list badges). */
export function nextDeadline(deadlines: Deadline[], today: string): Deadline | null {
  const upcoming = deadlines
    .filter((d): d is Deadline & { date: string } => !!d.date && d.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  return upcoming[0] ?? null;
}
