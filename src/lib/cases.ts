import { calculateClaim, RULES_VERSION, type ClaimInput, type ClaimResult } from '../rules';
import { supabase } from './supabase';
import type { CaseStatus, ClaimCase, NewCase } from './types';

const nz = (v: string | undefined | null) => (v && v.trim().length > 0 ? v.trim() : null);

/** Build the rules-engine input from a case row. */
export function caseToInput(c: Pick<ClaimCase,
  'convention' | 'claim_type' | 'delivery_date' | 'expected_delivery_date' | 'takeover_date' | 'aware_date' |
  'event_date' | 'apparent' | 'wilful_misconduct' | 'weight_kg' | 'packages' | 'cargo_value' | 'currency'>,
  sdrRate: number | null,
): ClaimInput {
  return {
    convention: c.convention,
    claimType: c.claim_type,
    deliveryDate: c.delivery_date ?? undefined,
    expectedDeliveryDate: c.expected_delivery_date ?? undefined,
    takeoverDate: c.takeover_date ?? undefined,
    awareDate: c.aware_date ?? undefined,
    eventDate: c.event_date ?? undefined,
    apparent: c.apparent ?? undefined,
    wilfulMisconduct: c.wilful_misconduct,
    weightKg: c.weight_kg ?? undefined,
    packages: c.packages ?? undefined,
    cargoValue: c.cargo_value ?? undefined,
    sdrRate: sdrRate ?? undefined,
    currency: c.currency,
  };
}

/** Columns derived from the rules engine, stored for sorting / reminders. */
export function derivedColumns(result: ClaimResult) {
  return {
    notice_deadline: result.deadlines.find((d) => d.kind === 'notice')?.date ?? null,
    time_bar_date: result.deadlines.find((d) => d.kind === 'time_bar')?.date ?? null,
    limit_sdr: result.limit.sdr,
    limit_amount: result.limit.amount,
  };
}

export async function listCases(organizationId: string): Promise<ClaimCase[]> {
  const { data, error } = await supabase
    .from('cases')
    .select('*')
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as ClaimCase[];
}

export async function getCase(id: string): Promise<ClaimCase | null> {
  const { data, error } = await supabase.from('cases').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return (data as ClaimCase | null) ?? null;
}

export async function createCase(input: Omit<NewCase, 'notice_deadline' | 'time_bar_date' | 'limit_sdr' | 'limit_amount'>, sdrRate: number | null) {
  const result = calculateClaim(caseToInput(input, sdrRate));
  if (result.errors.length) throw new Error(result.errors.join('\n'));
  const row = {
    ...input,
    reference: input.reference.trim(),
    title: input.title.trim(),
    customer_name: nz(input.customer_name),
    carrier_name: nz(input.carrier_name),
    transport_doc: nz(input.transport_doc),
    notes: nz(input.notes),
    ...derivedColumns(result),
  };
  const { data, error } = await supabase.from('cases').insert(row).select('*').single();
  if (error) throw error;
  return data as ClaimCase;
}

export type CaseFields = Omit<NewCase, 'notice_deadline' | 'time_bar_date' | 'limit_sdr' | 'limit_amount'>;

/** Update editable fields and recompute deadlines/limits with the rules engine. */
export async function updateCase(id: string, input: Omit<CaseFields, 'organization_id' | 'created_by' | 'status' | 'recovered_amount'>, sdrRate: number | null) {
  const result = calculateClaim(caseToInput(input, sdrRate));
  if (result.errors.length) throw new Error(result.errors.join('\n'));
  const row = {
    ...input,
    reference: input.reference.trim(),
    title: input.title.trim(),
    customer_name: nz(input.customer_name),
    carrier_name: nz(input.carrier_name),
    transport_doc: nz(input.transport_doc),
    notes: nz(input.notes),
    ...derivedColumns(result),
  };
  const { error } = await supabase.from('cases').update(row).eq('id', id);
  if (error) throw error;
}

export async function setFollowUp(id: string, date: string | null) {
  const { error } = await supabase.from('cases').update({ next_follow_up: date }).eq('id', id);
  if (error) throw error;
}

export async function setChecklist(id: string, checklist: Record<string, boolean>) {
  const { error } = await supabase.from('cases').update({ checklist }).eq('id', id);
  if (error) throw error;
}

export async function updateCaseStatus(id: string, status: CaseStatus) {
  const { error } = await supabase.from('cases').update({ status }).eq('id', id);
  if (error) throw error;
}

export async function updateCaseAmounts(id: string, claimed: number | null, recovered: number | null) {
  const { error } = await supabase
    .from('cases')
    .update({ claimed_amount: claimed, recovered_amount: recovered })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteCase(id: string) {
  const { error } = await supabase.from('cases').delete().eq('id', id);
  if (error) throw error;
}

export async function saveCalculation(params: {
  organizationId: string;
  userId: string;
  input: ClaimInput;
  result: ClaimResult;
  caseId?: string | null;
}) {
  const { error } = await supabase.from('calculations').insert({
    organization_id: params.organizationId,
    case_id: params.caseId ?? null,
    convention: params.input.convention,
    claim_type: params.input.claimType,
    input: params.input,
    result: params.result,
    rules_version: RULES_VERSION,
    created_by: params.userId,
  });
  if (error) throw error;
}

export interface SavedCalculation {
  id: string;
  convention: string;
  claim_type: string;
  input: ClaimInput;
  result: ClaimResult;
  created_at: string;
}

export async function listCalculations(organizationId: string, limit = 10): Promise<SavedCalculation[]> {
  const { data, error } = await supabase
    .from('calculations')
    .select('id, convention, claim_type, input, result, created_at')
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as SavedCalculation[];
}
