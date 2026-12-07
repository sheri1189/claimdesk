import { CONVENTIONS, formatDate } from '../rules';
import { checklistFor, checklistProgress } from './checklist';
import { money } from './meta';
import type { Evidence } from './evidence';
import type { ClaimCase, Organization } from './types';
import type { Activity, Letter, Payment } from './workflow';
import { calculateClaim } from '../rules';
import { caseToInput } from './cases';

function esc(s: unknown) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** One printable PDF with everything a carrier or insurer asks for. Photos use short-lived signed URLs. */
export function claimPackHtml(p: {
  item: ClaimCase;
  org: Organization | null;
  sdrRate: number | null;
  evidence: Evidence[];
  payments: Payment[];
  letters: Letter[];
  activity: Activity[];
}) {
  const { item, org } = p;
  const res = calculateClaim(caseToInput(item, p.sdrRate));
  const conv = CONVENTIONS[item.convention];
  const items = checklistFor(item.convention, item.claim_type);
  const prog = checklistProgress(items, item.checklist);
  const received = p.payments.reduce((s, x) => s + Number(x.amount), 0);

  const row = (k: string, v: unknown) => (v === null || v === undefined || v === '' ? '' : `<tr><td class="k">${esc(k)}</td><td>${esc(v)}</td></tr>`);

  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><style>
  @page { margin: 18mm 16mm; }
  body { font-family: -apple-system, Helvetica, Arial, sans-serif; color:#0B1324; font-size:10.5pt; line-height:1.45; }
  h1 { font-size:20pt; margin:0 0 2px; } h2 { font-size:12.5pt; margin:22px 0 8px; border-bottom:2px solid #2F5BFF; padding-bottom:4px; }
  .sub { color:#64748B; font-size:9.5pt; } table { width:100%; border-collapse:collapse; }
  td { padding:5px 6px; border-bottom:1px solid #E3E8F0; vertical-align:top; } td.k { width:34%; color:#64748B; }
  .photos { display:flex; flex-wrap:wrap; gap:8px; } .photos img { width:31%; height:150px; object-fit:cover; border-radius:6px; border:1px solid #E3E8F0; }
  .warn { background:#FFF7E6; border:1px solid #F5D08A; padding:8px 10px; border-radius:6px; margin:6px 0; font-size:9.5pt; }
  pre { white-space:pre-wrap; font-family:inherit; margin:0 0 6px; } .letter { page-break-inside:avoid; margin-bottom:14px; }
  .foot { margin-top:26px; color:#94A3B8; font-size:8pt; }
  </style></head><body>
  <div class="sub">${esc(org?.name)} · Claim pack</div>
  <h1>${esc(item.title)}</h1>
  <div class="sub">${esc(item.reference)} · ${esc(conv.name)} · ${esc(item.claim_type)} · prepared ${esc(formatDate(new Date().toISOString().slice(0, 10)))}</div>

  <h2>Shipment</h2>
  <table>
    ${row('Customer', item.customer_name)}${row('Carrier', item.carrier_name)}${row('Transport document', item.transport_doc)}
    ${row('Delivered / received', item.delivery_date && formatDate(item.delivery_date))}${row('Expected delivery', item.expected_delivery_date && formatDate(item.expected_delivery_date))}
    ${row('Taken over', item.takeover_date && formatDate(item.takeover_date))}${row('Event date', item.event_date && formatDate(item.event_date))}
    ${row('Weight affected', item.weight_kg != null ? `${item.weight_kg} kg` : '')}${row('Packages', item.packages)}${row('Cargo value', item.cargo_value != null ? money(item.cargo_value, item.currency) : '')}
    ${row('Amount claimed', item.claimed_amount != null ? money(item.claimed_amount, item.currency) : '')}${row('Received so far', received ? money(received, item.currency) : '')}
  </table>
  ${item.notes ? `<h2>Description</h2><pre>${esc(item.notes)}</pre>` : ''}

  <h2>Deadlines and liability limit</h2>
  <table>
    ${res.deadlines.map((d) => row(d.label, `${d.date ? formatDate(d.date) : 'See rule'} — ${d.rule} (${d.source})`)).join('')}
    ${row('Liability limit', res.limit.amount != null ? `${money(res.limit.amount, res.limit.currency ?? item.currency)} (${res.limit.basis})` : res.limit.basis)}
  </table>
  ${res.warnings.map((w) => `<div class="warn">${esc(w)}</div>`).join('')}

  <h2>Supporting documents (${prog.done} of ${prog.total} ready)</h2>
  <table>${items.map((i) => `<tr><td class="k">${item.checklist?.[i.key] ? '☑' : '☐'} ${esc(i.label)}</td><td>${esc(i.hint ?? '')}</td></tr>`).join('')}</table>

  ${p.evidence.length ? `<h2>Photo evidence (${p.evidence.length})</h2><div class="photos">${p.evidence.filter((e) => e.url).map((e) => `<img src="${esc(e.url)}"/>`).join('')}</div>` : ''}

  ${p.letters.length ? `<h2>Correspondence</h2>${p.letters.map((l) => `<div class="letter"><b>${esc(l.subject)}</b> <span class="sub">${esc(formatDate(l.created_at.slice(0, 10)))}</span><pre>${esc(l.body)}</pre></div>`).join('')}` : ''}

  ${p.activity.length ? `<h2>Timeline</h2><table>${[...p.activity].reverse().map((a) => `<tr><td class="k">${esc(formatDate(a.created_at.slice(0, 10)))}</td><td>${esc(a.message)}</td></tr>`).join('')}</table>` : ''}

  <div class="foot">Prepared with ClaimDesk. Decision support only, not legal advice. Check all dates and amounts before sending.</div>
  </body></html>`;
}
