import { supabase } from './supabase';

// ------------------------------------------------------------------ Activity
export type ActivityKind = 'created' | 'status' | 'note' | 'evidence' | 'letter' | 'payment' | 'follow_up' | 'edit';
export interface Activity {
  id: string;
  case_id: string;
  kind: ActivityKind;
  message: string;
  meta: Record<string, unknown>;
  created_by: string | null;
  created_at: string;
}

export async function listActivity(caseId: string): Promise<Activity[]> {
  const { data, error } = await supabase.from('case_activity').select('*').eq('case_id', caseId).order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return (data ?? []) as Activity[];
}

export async function addNote(p: { caseId: string; organizationId: string; userId: string; text: string }) {
  const { error } = await supabase.from('case_activity').insert({
    case_id: p.caseId,
    organization_id: p.organizationId,
    kind: 'note',
    message: p.text.trim(),
    created_by: p.userId,
  });
  if (error) throw error;
}

export async function deleteNote(id: string) {
  const { error } = await supabase.from('case_activity').delete().eq('id', id);
  if (error) throw error;
}

// ------------------------------------------------------------------ Payments (recovery ledger)
export interface Payment {
  id: string;
  case_id: string;
  organization_id: string;
  amount: number;
  currency: string;
  received_on: string;
  payer: string | null;
  reference: string | null;
  created_at: string;
}

export async function listPayments(caseId: string): Promise<Payment[]> {
  const { data, error } = await supabase.from('case_payments').select('*').eq('case_id', caseId).order('received_on', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Payment[];
}

export interface LedgerRow extends Payment {
  cases: { reference: string; title: string } | null;
}

export async function listOrgPayments(organizationId: string): Promise<LedgerRow[]> {
  const { data, error } = await supabase
    .from('case_payments')
    .select('*, cases(reference, title)')
    .eq('organization_id', organizationId)
    .order('received_on', { ascending: false })
    .limit(500);
  if (error) throw error;
  return (data ?? []) as unknown as LedgerRow[];
}

export async function addPayment(p: { caseId: string; organizationId: string; userId: string; amount: number; currency: string; receivedOn: string; payer?: string; reference?: string }) {
  const { error } = await supabase.from('case_payments').insert({
    case_id: p.caseId,
    organization_id: p.organizationId,
    amount: p.amount,
    currency: p.currency,
    received_on: p.receivedOn,
    payer: p.payer?.trim() || null,
    reference: p.reference?.trim() || null,
    created_by: p.userId,
  });
  if (error) throw error;
}

export async function deletePayment(id: string) {
  const { error } = await supabase.from('case_payments').delete().eq('id', id);
  if (error) throw error;
}

// ------------------------------------------------------------------ Letters
export type LetterKind = 'notice' | 'claim' | 'follow_up' | 'extension';
export interface Letter {
  id: string;
  case_id: string;
  kind: LetterKind;
  recipient: string | null;
  subject: string;
  body: string;
  created_at: string;
}

export async function listLetters(caseId: string): Promise<Letter[]> {
  const { data, error } = await supabase.from('case_letters').select('*').eq('case_id', caseId).order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Letter[];
}

export async function getLetter(id: string): Promise<Letter | null> {
  const { data, error } = await supabase.from('case_letters').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return (data as Letter | null) ?? null;
}

export async function saveLetter(p: { caseId: string; organizationId: string; userId: string; kind: LetterKind; recipient: string; subject: string; body: string }) {
  const { error } = await supabase.from('case_letters').insert({
    case_id: p.caseId,
    organization_id: p.organizationId,
    kind: p.kind,
    recipient: p.recipient.trim() || null,
    subject: p.subject.trim(),
    body: p.body,
    created_by: p.userId,
  });
  if (error) throw error;
}

export async function deleteLetter(id: string) {
  const { error } = await supabase.from('case_letters').delete().eq('id', id);
  if (error) throw error;
}

// ------------------------------------------------------------------ Team
export type Role = 'owner' | 'admin' | 'member';
export interface Member {
  user_id: string;
  full_name: string | null;
  email: string | null;
  role: Role;
  joined_at: string;
}
export interface Invite {
  id: string;
  email: string;
  role: 'admin' | 'member';
  created_at: string;
  accepted_at: string | null;
}
export interface PendingInvite {
  invite_id: string;
  organization_id: string;
  organization_name: string;
  role: string;
}

export async function listMembers(organizationId: string): Promise<Member[]> {
  const { data, error } = await supabase.rpc('org_members', { p_org: organizationId });
  if (error) throw error;
  return (data ?? []) as Member[];
}

export async function myRole(organizationId: string): Promise<Role | null> {
  const { data, error } = await supabase.rpc('my_role', { p_org: organizationId });
  if (error) return null;
  return (data as Role | null) ?? null;
}

export async function listInvites(organizationId: string): Promise<Invite[]> {
  const { data, error } = await supabase
    .from('organization_invites')
    .select('id, email, role, created_at, accepted_at')
    .eq('organization_id', organizationId)
    .is('accepted_at', null)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Invite[];
}

export async function inviteMember(p: { organizationId: string; userId: string; email: string; role: 'admin' | 'member' }) {
  const { error } = await supabase.from('organization_invites').insert({
    organization_id: p.organizationId,
    email: p.email.trim().toLowerCase(),
    role: p.role,
    invited_by: p.userId,
  });
  if (error) {
    if (error.code === '23505') throw new Error('This email already has a pending invite.');
    if (error.code === '42501') throw new Error('Only owners and admins can invite teammates.');
    throw error;
  }
}

export async function revokeInvite(id: string) {
  const { error } = await supabase.from('organization_invites').delete().eq('id', id);
  if (error) throw error;
}

export async function removeMember(organizationId: string, userId: string) {
  const { error } = await supabase.rpc('remove_member', { p_org: organizationId, p_user: userId });
  if (error) throw error;
}

export async function myPendingInvites(): Promise<PendingInvite[]> {
  const { data, error } = await supabase.rpc('my_pending_invites');
  if (error) return [];
  return (data ?? []) as PendingInvite[];
}

export async function acceptInvite(inviteId: string) {
  const { error } = await supabase.rpc('accept_invite', { p_invite: inviteId });
  if (error) throw error;
}
