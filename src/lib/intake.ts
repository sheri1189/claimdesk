import type { ClaimType, Convention } from '../rules';
import { isValidISODate } from '../rules';

/** Fields a claim email / message can fill in. Everything is optional: the user reviews before saving. */
export interface IntakeResult {
  title?: string;
  customer_name?: string;
  carrier_name?: string;
  transport_doc?: string;
  convention?: Convention;
  claim_type?: ClaimType;
  delivery_date?: string;
  weight_kg?: number;
  packages?: number;
  cargo_value?: number;
  claimed_amount?: number;
  notes?: string;
  source: 'rules' | 'ai';
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function iso(y: number, m: number, d: number) {
  const s = `${y}-${pad(m)}-${pad(d)}`;
  return isValidISODate(s) ? s : undefined;
}

/** Finds the first date in 2026-12-04, 04/12/2026, 4 Dec 2026 or Dec 4, 2026 form. Day-first for numeric dates (UK/EU/PK). */
export function findDate(text: string): string | undefined {
  let m = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = text.match(/\b(\d{1,2})[/.](\d{1,2})[/.](20\d{2})\b/);
  if (m) return iso(+m[3], +m[2], +m[1]);
  m = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(20\d{2})\b/);
  if (m && MONTHS[m[2].slice(0, 4).toLowerCase()] !== undefined) return iso(+m[3], MONTHS[m[2].slice(0, 4).toLowerCase()], +m[1]);
  if (m && MONTHS[m[2].slice(0, 3).toLowerCase()] !== undefined) return iso(+m[3], MONTHS[m[2].slice(0, 3).toLowerCase()], +m[1]);
  m = text.match(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d{2})\b/);
  if (m && MONTHS[m[1].slice(0, 3).toLowerCase()] !== undefined) return iso(+m[3], MONTHS[m[1].slice(0, 3).toLowerCase()], +m[2]);
  return undefined;
}

function num(s: string) {
  const n = Number(s.replace(/,/g, ''));
  return Number.isFinite(n) ? n : undefined;
}

/**
 * Offline parser. It only reads what is clearly written in the text and never guesses:
 * a field it cannot find stays empty for the user to fill.
 */
export function parseClaimText(raw: string): IntakeResult {
  const text = raw.replace(/\r/g, '');
  const out: IntakeResult = { source: 'rules' };
  const lower = text.toLowerCase();

  // Transport document
  const awb = text.match(/\b(\d{3}[- ]?\d{7,8})\b/);
  const cmr = text.match(/\bCMR\s*(?:no\.?|number|#|:)?\s*([A-Z0-9][A-Z0-9/-]{3,})/i);
  const bl = text.match(/\b(?:B\/?L|bill of lading)\s*(?:no\.?|number|#|:)?\s*([A-Z0-9][A-Z0-9/-]{4,})/i);
  const awbLabel = text.match(/\b(?:AWB|MAWB|HAWB|air waybill)\s*(?:no\.?|number|#|:)?\s*([0-9][0-9 -]{9,13})/i);
  if (awbLabel) out.transport_doc = awbLabel[1].trim();
  else if (cmr) out.transport_doc = cmr[1];
  else if (bl) out.transport_doc = bl[1];
  else if (awb) out.transport_doc = awb[1];

  // Regime
  if (/\b(awb|air ?waybill|airline|air freight|flight|montreal)\b/i.test(text)) out.convention = 'montreal';
  else if (/\bcmr\b|\btrailer\b|\btruck\b|\broad\b|\bhaulier\b/i.test(text)) out.convention = 'cmr';
  else if (/\b(b\/l|bill of lading|container|vessel|sea freight|ocean|hague)\b/i.test(text)) out.convention = 'hague_visby';

  // Claim type: loss and delay only when stated; damage otherwise only if stated
  const damage = /\b(damag\w*|crush\w*|broken|wet|torn|dent\w*|leak\w*|smash\w*)\b/i.test(text);
  const loss = /\b(lost|missing|shortage|short[- ]?landed|non[- ]?delivery|not delivered|pilfer\w*|stolen|theft)\b/i.test(text);
  const delay = /\b(delay\w*|late delivery|arrived late)\b/i.test(text);
  if (damage) out.claim_type = 'damage';
  else if (loss) out.claim_type = 'loss';
  else if (delay) out.claim_type = 'delay';

  // Delivery date: a date next to a delivery word, else none (we do not take the first random date)
  const delivered = text.match(/(?:deliver\w*|received|pod|arrived)[^\n.]{0,40}?(\d{4}-\d{2}-\d{2}|\d{1,2}[/.]\d{1,2}[/.]20\d{2}|\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]{3,9}\.?,?\s+20\d{2}|[A-Za-z]{3,9}\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s+20\d{2})/i);
  if (delivered) out.delivery_date = findDate(delivered[1]);

  // Weight and packages
  const kg = text.match(/(\d[\d,]*(?:\.\d+)?)\s*(?:kgs?|kilo(?:gram)?s?)\b/i);
  if (kg) out.weight_kg = num(kg[1]);
  const pk = text.match(/(\d[\d,]*)\s*(?:pkgs?|packages?|cartons?|pallets?|pieces|pcs|boxes|crates)\b/i);
  if (pk) out.packages = num(pk[1]);

  // Money: label decides whether it is the claim or the cargo value
  const money = '(?:£|€|\\$|GBP|EUR|USD|AED)\\s?(\\d[\\d,]*(?:\\.\\d{1,2})?)|(\\d[\\d,]*(?:\\.\\d{1,2})?)\\s?(?:GBP|EUR|USD|AED)';
  const pick = (re: RegExp) => {
    const m = text.match(re);
    if (!m) return undefined;
    const v = m.slice(1).find((g) => g !== undefined);
    return v ? num(v) : undefined;
  };
  out.claimed_amount = pick(new RegExp(`(?:claim(?:ed|ing)?|amount claimed|total claim)[^\\n\\d£€$]{0,25}(?:${money})`, 'i'));
  out.cargo_value = pick(new RegExp(`(?:invoice|cargo|goods|shipment)\\s*value[^\\n\\d£€$]{0,15}(?:${money})`, 'i'));

  // Parties
  const carrier = text.match(/(?:carrier|airline|haulier|shipping line)\s*[:\-]\s*([^\n,;]{2,50})/i);
  if (carrier) out.carrier_name = carrier[1].trim();
  const customer = text.match(/(?:customer|consignee|shipper|cargo owner)\s*[:\-]\s*([^\n,;]{2,60})/i);
  if (customer) out.customer_name = customer[1].trim();

  // Title: subject line if present, else a short generated one
  const subj = text.match(/^\s*subject\s*:\s*(.{3,100})$/im);
  if (subj) out.title = subj[1].replace(/^(re|fw|fwd)\s*:\s*/i, '').trim();
  else if (out.claim_type) {
    const what = { damage: 'Damaged cargo', loss: 'Missing cargo', delay: 'Delayed cargo' }[out.claim_type];
    out.title = out.transport_doc ? `${what} – ${out.transport_doc}` : what;
  }

  out.notes = text.trim().slice(0, 1500);
  void lower;
  return out;
}
