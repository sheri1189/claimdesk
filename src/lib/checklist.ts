import type { ClaimType, Convention } from '../rules';

export interface ChecklistItem {
  key: string;
  label: string;
  hint?: string;
}

const TRANSPORT_DOC: Record<Convention, ChecklistItem> = {
  montreal: { key: 'transport_doc', label: 'Air waybill (AWB)', hint: 'House and master AWB if consolidated' },
  cmr: { key: 'transport_doc', label: 'CMR consignment note', hint: 'Copy with any reservations written on it' },
  hague_visby: { key: 'transport_doc', label: 'Bill of lading', hint: 'Plus seal numbers and container details' },
  bifa: { key: 'transport_doc', label: 'Booking / forwarding instructions', hint: 'Show the BIFA STC applied' },
};

/** Evidence a claims handler normally needs. Practical guidance, not a legal requirement list. */
export function checklistFor(convention: Convention, claimType: ClaimType): ChecklistItem[] {
  const base: ChecklistItem[] = [
    TRANSPORT_DOC[convention],
    { key: 'invoice', label: 'Commercial invoice', hint: 'Proves the value of the goods' },
    { key: 'packing_list', label: 'Packing list', hint: 'Pieces, weights and dimensions' },
    { key: 'notice_sent', label: 'Written notice sent to carrier', hint: 'Keep proof of the date it was sent' },
  ];

  if (claimType === 'damage') {
    base.push(
      { key: 'photos', label: 'Photos of damage & packaging', hint: 'Outer packaging, labels, seals, goods' },
      { key: 'delivery_receipt', label: 'Delivery receipt with remarks', hint: 'POD noting the damage' },
      { key: 'survey', label: 'Survey / inspection report', hint: 'Independent surveyor if value is high' },
      { key: 'repair_quote', label: 'Repair quote or write-off proof' },
    );
  } else if (claimType === 'loss') {
    base.push(
      { key: 'shortage_report', label: 'Shortage / non-delivery report', hint: 'Tally sheet or carrier confirmation' },
      { key: 'trace_request', label: 'Trace request & carrier reply' },
      { key: 'weight_proof', label: 'Proof of weight shipped', hint: 'Needed to calculate the per-kg limit' },
    );
  } else {
    base.push(
      { key: 'agreed_date', label: 'Proof of agreed delivery date', hint: 'Booking confirmation or contract' },
      { key: 'delay_costs', label: 'Evidence of delay costs', hint: 'Penalties, extra freight, lost sales' },
    );
  }

  base.push({ key: 'claim_amount', label: 'Claim calculation', hint: 'How the amount claimed is worked out' });
  return base;
}

export function checklistProgress(items: ChecklistItem[], state: Record<string, boolean> | null | undefined) {
  const done = items.filter((i) => state?.[i.key]).length;
  return { done, total: items.length, pct: items.length ? done / items.length : 0 };
}
