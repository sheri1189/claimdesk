import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { CONVENTIONS, requiredFields, type ClaimInput, type ClaimType, type Convention } from '../rules';
import { DateField, Field, Segmented, ToggleRow } from './ui';

export interface ClaimFormState {
  convention: Convention;
  claimType: ClaimType;
  deliveryDate: string;
  expectedDeliveryDate: string;
  takeoverDate: string;
  awareDate: string;
  eventDate: string;
  apparent: boolean;
  wilfulMisconduct: boolean;
  weightKg: string;
  packages: string;
  cargoValue: string;
}

export const emptyClaimForm: ClaimFormState = {
  convention: 'montreal',
  claimType: 'damage',
  deliveryDate: '',
  expectedDeliveryDate: '',
  takeoverDate: '',
  awareDate: '',
  eventDate: '',
  apparent: false,
  wilfulMisconduct: false,
  weightKg: '',
  packages: '',
  cargoValue: '',
};

export function parseNum(v: string): number | undefined {
  const n = Number(v.replace(/,/g, '').trim());
  return v.trim() === '' || !Number.isFinite(n) ? undefined : n;
}

/** Only fields relevant to the selected convention are passed to the engine. */
export function formToInput(f: ClaimFormState, sdrRate: number | null | undefined, currency: string): ClaimInput {
  const req = requiredFields(f.convention, f.claimType);
  return {
    convention: f.convention,
    claimType: f.claimType,
    deliveryDate: req.deliveryDate ? f.deliveryDate || undefined : undefined,
    expectedDeliveryDate: req.expectedDeliveryDate ? f.expectedDeliveryDate || undefined : undefined,
    takeoverDate: req.takeoverDate ? f.takeoverDate || undefined : undefined,
    awareDate: req.awareDate ? f.awareDate || undefined : undefined,
    eventDate: req.eventDate ? f.eventDate || undefined : undefined,
    apparent: req.apparent ? f.apparent : undefined,
    wilfulMisconduct: req.wilfulMisconduct ? f.wilfulMisconduct : undefined,
    weightKg: parseNum(f.weightKg),
    packages: req.packages ? parseNum(f.packages) : undefined,
    cargoValue: req.cargoValue ? parseNum(f.cargoValue) : undefined,
    sdrRate: sdrRate ?? undefined,
    currency,
  };
}

const conventionOptions: { value: Convention; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { value: 'montreal', label: 'Air', icon: 'airplane-outline' },
  { value: 'cmr', label: 'Road', icon: 'bus-outline' },
  { value: 'hague_visby', label: 'Sea', icon: 'boat-outline' },
  { value: 'bifa', label: 'BIFA', icon: 'document-text-outline' },
];

const typeOptions: { value: ClaimType; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { value: 'damage', label: 'Damage', icon: 'construct-outline' },
  { value: 'loss', label: 'Loss', icon: 'cube-outline' },
  { value: 'delay', label: 'Delay', icon: 'time-outline' },
];

export function ClaimInputs({
  value,
  onChange,
  currency,
}: {
  value: ClaimFormState;
  onChange: (next: ClaimFormState) => void;
  currency: string;
}) {
  const set = <K extends keyof ClaimFormState>(k: K, v: ClaimFormState[K]) => onChange({ ...value, [k]: v });
  const req = requiredFields(value.convention, value.claimType);
  const deliveryLabel =
    value.claimType === 'delay'
      ? 'Date cargo was placed at disposal'
      : value.convention === 'montreal'
        ? 'Date cargo was received'
        : 'Delivery date';

  return (
    <>
      <Segmented label={`Transport regime · ${CONVENTIONS[value.convention].name}`} options={conventionOptions} value={value.convention} onChange={(v) => set('convention', v)} />
      <Segmented label="Claim type" options={typeOptions} value={value.claimType} onChange={(v) => set('claimType', v)} />

      {req.deliveryDate ? (
        <DateField
          label={deliveryLabel}
          value={value.deliveryDate}
          onChange={(v) => set('deliveryDate', v)}
          hint={value.claimType === 'loss' ? 'Leave empty if the goods never arrived.' : undefined}
        />
      ) : null}
      {req.expectedDeliveryDate ? (
        <DateField label="Agreed / expected delivery date" value={value.expectedDeliveryDate} onChange={(v) => set('expectedDeliveryDate', v)} hint="Used when the goods never arrived." />
      ) : null}
      {req.takeoverDate ? (
        <DateField label="Date carrier took over the goods" value={value.takeoverDate} onChange={(v) => set('takeoverDate', v)} hint="CMR total loss with no agreed delivery date." />
      ) : null}
      {req.awareDate ? <DateField label="Date customer became aware" value={value.awareDate} onChange={(v) => set('awareDate', v)} /> : null}
      {req.eventDate ? <DateField label="Date of the event / occurrence" value={value.eventDate} onChange={(v) => set('eventDate', v)} /> : null}
      {req.apparent ? (
        <ToggleRow icon="eye-outline" label="Damage was visible at delivery" hint="e.g. crushed or wet boxes at hand-over" value={value.apparent} onChange={(v) => set('apparent', v)} />
      ) : null}
      {req.wilfulMisconduct ? (
        <ToggleRow icon="warning-outline" label="Wilful misconduct alleged" hint="Extends the CMR time bar to 3 years" value={value.wilfulMisconduct} onChange={(v) => set('wilfulMisconduct', v)} />
      ) : null}

      <Field label="Gross weight affected" icon="barbell-outline" suffix="kg" value={value.weightKg} onChangeText={(v) => set('weightKg', v)} keyboardType="decimal-pad" placeholder="e.g. 180" />
      {req.packages ? (
        <Field label="Packages / units affected" icon="cube-outline" suffix="pcs" value={value.packages} onChangeText={(v) => set('packages', v)} keyboardType="number-pad" placeholder="e.g. 4" />
      ) : null}
      {req.cargoValue ? (
        <Field label="Value of goods affected" icon="cash-outline" suffix={currency} value={value.cargoValue} onChangeText={(v) => set('cargoValue', v)} keyboardType="decimal-pad" placeholder="e.g. 2,500" />
      ) : null}
    </>
  );
}

/** Fill the rules form from a saved case (used by the edit screen). */
export function caseToForm(c: {
  convention: Convention; claim_type: ClaimType; delivery_date: string | null; expected_delivery_date: string | null;
  takeover_date: string | null; aware_date: string | null; event_date: string | null; apparent: boolean | null;
  wilful_misconduct: boolean; weight_kg: number | null; packages: number | null; cargo_value: number | null;
}): ClaimFormState {
  const s = (n: number | null) => (n == null ? '' : String(n));
  return {
    convention: c.convention,
    claimType: c.claim_type,
    deliveryDate: c.delivery_date ?? '',
    expectedDeliveryDate: c.expected_delivery_date ?? '',
    takeoverDate: c.takeover_date ?? '',
    awareDate: c.aware_date ?? '',
    eventDate: c.event_date ?? '',
    apparent: !!c.apparent,
    wilfulMisconduct: c.wilful_misconduct,
    weightKg: s(c.weight_kg),
    packages: s(c.packages),
    cargoValue: s(c.cargo_value),
  };
}
