import type { ClaimType, Convention } from '../rules';

export type CaseStatus =
  | 'open'
  | 'notified'
  | 'claim_submitted'
  | 'negotiating'
  | 'recovered'
  | 'rejected'
  | 'closed';

export const CASE_STATUSES: { value: CaseStatus; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'notified', label: 'Carrier notified' },
  { value: 'claim_submitted', label: 'Claim submitted' },
  { value: 'negotiating', label: 'Negotiating' },
  { value: 'recovered', label: 'Recovered' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'closed', label: 'Closed' },
];

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  organization_id: string | null;
}

export interface Organization {
  id: string;
  name: string;
  country: string;
  base_currency: string;
  sdr_rate: number | null;
}

export interface ClaimCase {
  id: string;
  organization_id: string;
  reference: string;
  title: string;
  convention: Convention;
  claim_type: ClaimType;
  status: CaseStatus;
  customer_name: string | null;
  carrier_name: string | null;
  transport_doc: string | null;
  delivery_date: string | null;
  expected_delivery_date: string | null;
  takeover_date: string | null;
  aware_date: string | null;
  event_date: string | null;
  apparent: boolean | null;
  wilful_misconduct: boolean;
  weight_kg: number | null;
  packages: number | null;
  cargo_value: number | null;
  claimed_amount: number | null;
  recovered_amount: number | null;
  currency: string;
  notice_deadline: string | null;
  time_bar_date: string | null;
  limit_sdr: number | null;
  limit_amount: number | null;
  notes: string | null;
  next_follow_up: string | null;
  checklist: Record<string, boolean>;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type NewCase = Omit<ClaimCase, 'id' | 'created_at' | 'updated_at' | 'next_follow_up' | 'checklist'> &
  Partial<Pick<ClaimCase, 'next_follow_up' | 'checklist'>>;
