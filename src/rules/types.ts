export type Convention = 'montreal' | 'cmr' | 'hague_visby' | 'bifa';
export type ClaimType = 'damage' | 'loss' | 'delay';

export interface ClaimInput {
  convention: Convention;
  claimType: ClaimType;
  /** Montreal: date cargo received. CMR / Hague-Visby: delivery date. Delay: date cargo was placed at disposal. */
  deliveryDate?: string;
  /** Agreed / expected delivery date (used when goods never arrived). */
  expectedDeliveryDate?: string;
  /** CMR only: date the carrier took over the goods. */
  takeoverDate?: string;
  /** BIFA only: date the customer became (or should have become) aware of the event. */
  awareDate?: string;
  /** BIFA only: date of the alleged event or occurrence. */
  eventDate?: string;
  /** Was the loss/damage apparent at delivery? (CMR / Hague-Visby notice rules) */
  apparent?: boolean;
  /** CMR only: carrier wilful misconduct alleged (extends time bar to 3 years). */
  wilfulMisconduct?: boolean;
  /** Gross weight of the goods lost or damaged, in kg. */
  weightKg?: number;
  /** Hague-Visby: number of packages / units affected. */
  packages?: number;
  /** Value of the goods lost or damaged, in `currency`. */
  cargoValue?: number;
  /** How many units of `currency` one SDR is worth (user-entered, check IMF). */
  sdrRate?: number;
  currency?: string;
}

export type DeadlineKind = 'notice' | 'time_bar';

export interface Deadline {
  kind: DeadlineKind;
  label: string;
  /** null when the rule has no fixed date (e.g. "at delivery" already passed / unknown). */
  date: string | null;
  rule: string;
  source: string;
}

export interface LiabilityLimit {
  sdr: number | null;
  amount: number | null;
  currency: string | null;
  basis: string;
  source: string;
}

export interface ClaimResult {
  conventionName: string;
  deadlines: Deadline[];
  limit: LiabilityLimit;
  warnings: string[];
  errors: string[];
}
