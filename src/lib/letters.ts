import { CONVENTIONS, formatDate, todayISO } from '../rules';
import { money } from './meta';
import type { ClaimCase, Organization, Profile } from './types';
import type { LetterKind } from './workflow';

export const LETTER_KINDS: { kind: LetterKind; title: string; description: string; icon: string }[] = [
  { kind: 'notice', title: 'Notice of claim', description: 'Hold the carrier liable within the notice period', icon: 'mail-outline' },
  { kind: 'claim', title: 'Formal claim', description: 'Claim the amount with supporting documents', icon: 'document-text-outline' },
  { kind: 'follow_up', title: 'Follow-up / chaser', description: 'Ask for a response to the claim', icon: 'repeat-outline' },
  { kind: 'extension', title: 'Time-bar extension request', description: 'Ask the carrier to extend the time bar', icon: 'hourglass-outline' },
];

function line(label: string, value: string | null | undefined) {
  return value ? `${label}: ${value}\n` : '';
}

/** Drafts a letter from case data. The user always reviews and edits before sending. */
export function draftLetter(kind: LetterKind, c: ClaimCase, org: Organization | null, profile: Profile | null) {
  const conv = CONVENTIONS[c.convention];
  const today = formatDate(todayISO());
  const carrier = c.carrier_name || '[Carrier name]';
  const signer = `${profile?.full_name || '[Your name]'}\n${org?.name || '[Company]'}`;
  const ref = `${c.reference}${c.transport_doc ? ` / ${c.transport_doc}` : ''}`;
  const what = { damage: 'damage to', loss: 'loss of', delay: 'delay in delivery of' }[c.claim_type];
  const facts =
    line('Our reference', c.reference) +
    line('Transport document', c.transport_doc) +
    line('Shipper / cargo owner', c.customer_name) +
    line('Date of delivery', c.delivery_date ? formatDate(c.delivery_date) : null) +
    line('Weight affected', c.weight_kg ? `${c.weight_kg} kg` : null) +
    line('Packages affected', c.packages ? String(c.packages) : null);

  switch (kind) {
    case 'notice':
      return {
        subject: `Notice of claim – ${ref}`,
        body: `${today}

To: ${carrier}

Dear Sir or Madam,

NOTICE OF CLAIM – ${ref}

We hereby give you formal notice of ${what} the cargo described below, carried under the terms of the ${conv.name}.

${facts}
Description: ${c.title}

We hold you fully responsible for all loss and damage arising, and we reserve all rights to claim. A detailed claim with supporting documents will follow. Please acknowledge receipt of this notice and confirm the claim reference you will use.

Please also notify your insurers.

Yours faithfully,

${signer}`,
      };
    case 'claim':
      return {
        subject: `Claim for ${money(c.claimed_amount, c.currency)} – ${ref}`,
        body: `${today}

To: ${carrier}

Dear Sir or Madam,

CLAIM – ${ref}

Further to our notice, we now submit our claim for ${what} the cargo described below, carried under the ${conv.name}.

${facts}
Description: ${c.title}

Amount claimed: ${money(c.claimed_amount, c.currency)}

Enclosed:
• Transport document
• Commercial invoice and packing list
• Photographs and delivery receipt with remarks
• Calculation of the amount claimed

Please confirm settlement within 30 days, or send your written reasons if you decline any part of this claim.

Yours faithfully,

${signer}`,
      };
    case 'follow_up':
      return {
        subject: `Follow-up: claim ${ref}`,
        body: `${today}

To: ${carrier}

Dear Sir or Madam,

FOLLOW-UP – CLAIM ${ref}

We refer to our claim${c.claimed_amount ? ` for ${money(c.claimed_amount, c.currency)}` : ''} regarding ${what} the cargo under the above reference. We have not yet received your settlement or a substantive reply.

Please confirm the status of this claim and the expected settlement date within 7 days.

${c.time_bar_date ? `Please note that the time bar for this claim falls on ${formatDate(c.time_bar_date)}. If it cannot be settled before then, please confirm an extension in writing.\n\n` : ''}Yours faithfully,

${signer}`,
      };
    case 'extension':
      return {
        subject: `Request for time-bar extension – ${ref}`,
        body: `${today}

To: ${carrier}

Dear Sir or Madam,

REQUEST FOR EXTENSION OF TIME – ${ref}

Our claim regarding ${what} the cargo under the above reference is still under discussion.${c.time_bar_date ? ` The time bar falls on ${formatDate(c.time_bar_date)}.` : ''}

To avoid unnecessary legal proceedings, please confirm in writing that you agree to extend the time for bringing suit by 3 months, on the same terms.

If we do not receive your written agreement before the time bar, we will have to protect our position by starting proceedings.

Yours faithfully,

${signer}`,
      };
  }
}

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Simple letterhead HTML for expo-print → PDF. */
export function letterHtml(subject: string, body: string, orgName: string) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><style>
  @page { margin: 22mm 20mm; }
  body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #0B1324; font-size: 12pt; line-height: 1.5; }
  .head { display:flex; justify-content:space-between; align-items:center; border-bottom: 3px solid #2F5BFF; padding-bottom: 10px; margin-bottom: 22px; }
  .org { font-size: 18pt; font-weight: 800; }
  .tag { color:#64748B; font-size: 9pt; }
  h1 { font-size: 13pt; margin: 0 0 14px; }
  pre { white-space: pre-wrap; font-family: inherit; margin:0; }
  .foot { margin-top: 30px; color:#94A3B8; font-size: 8pt; border-top:1px solid #E3E8F0; padding-top:8px; }
  </style></head><body>
  <div class="head"><div class="org">${escapeHtml(orgName)}</div><div class="tag">Cargo claims</div></div>
  <h1>${escapeHtml(subject)}</h1>
  <pre>${escapeHtml(body)}</pre>
  <div class="foot">Prepared with ClaimDesk</div>
  </body></html>`;
}
