import { parseClaimText, type IntakeResult } from './intake';
import { supabase } from './supabase';

/**
 * Tries the server-side AI function first (the AI key never lives in the app).
 * If the function is not deployed or fails, the offline parser is used instead.
 */
export async function extractClaim(text: string): Promise<IntakeResult> {
  try {
    const { data, error } = await supabase.functions.invoke('claim-intake', { body: { text } });
    if (!error && data && typeof data === 'object' && !(data as { error?: string }).error) {
      const d = data as Partial<IntakeResult>;
      const base = parseClaimText(text);
      // AI values win where present; the rules parser fills any gap.
      return { ...base, ...stripEmpty(d), notes: base.notes, source: 'ai' };
    }
  } catch {
    // fall through to the offline parser
  }
  return parseClaimText(text);
}

function stripEmpty<T extends object>(o: T): Partial<T> {
  const r: Partial<T> = {};
  for (const [k, v] of Object.entries(o)) if (v !== null && v !== undefined && v !== '') (r as Record<string, unknown>)[k] = v;
  return r;
}
