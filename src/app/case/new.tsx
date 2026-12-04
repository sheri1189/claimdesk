import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ClaimInputs, emptyClaimForm, formToInput, parseNum, type ClaimFormState } from '../../components/ClaimInputs';
import { ResultView } from '../../components/ResultView';
import { Button, Card, ErrorBox, Field, Notice, Screen, SectionHeader } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { createCase } from '../../lib/cases';
import { calculateClaim } from '../../rules';
import { space } from '../../theme';

function defaultRef() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `CL-${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

export default function NewCase() {
  const { organization, session } = useAuth();
  const router = useRouter();
  const currency = organization?.base_currency ?? 'GBP';

  const [reference, setReference] = useState(defaultRef());
  const [title, setTitle] = useState('');
  const [customer, setCustomer] = useState('');
  const [carrier, setCarrier] = useState('');
  const [transportDoc, setTransportDoc] = useState('');
  const [claimed, setClaimed] = useState('');
  const [notes, setNotes] = useState('');
  const [form, setForm] = useState<ClaimFormState>(emptyClaimForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sdrRate = organization?.sdr_rate ?? null;
  const input = useMemo(() => formToInput(form, sdrRate, currency), [form, sdrRate, currency]);
  const result = useMemo(() => calculateClaim(input), [input]);

  async function onSave() {
    setError(null);
    if (!organization || !session) return;
    if (reference.trim().length < 2) return setError('Add a case reference.');
    if (title.trim().length < 3) return setError('Add a short title, e.g. "Crushed cartons — LHR import".');
    if (result.errors.length) return setError(result.errors.join('\n'));

    setSaving(true);
    try {
      const created = await createCase(
        {
          organization_id: organization.id,
          reference,
          title,
          convention: input.convention,
          claim_type: input.claimType,
          status: 'open',
          customer_name: customer,
          carrier_name: carrier,
          transport_doc: transportDoc,
          delivery_date: input.deliveryDate ?? null,
          expected_delivery_date: input.expectedDeliveryDate ?? null,
          takeover_date: input.takeoverDate ?? null,
          aware_date: input.awareDate ?? null,
          event_date: input.eventDate ?? null,
          apparent: input.apparent ?? null,
          wilful_misconduct: !!input.wilfulMisconduct,
          weight_kg: input.weightKg ?? null,
          packages: input.packages ?? null,
          cargo_value: input.cargoValue ?? null,
          claimed_amount: parseNum(claimed) ?? null,
          recovered_amount: null,
          currency,
          notes,
          created_by: session.user.id,
        },
        sdrRate,
      );
      router.replace({ pathname: '/case/[id]', params: { id: created.id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the case');
      setSaving(false);
    }
  }

  return (
    <Screen edges={['bottom']}>
      <ErrorBox message={error} />

      <SectionHeader title="Case details" />
      <Card>
        <Field label="Reference" icon="pricetag-outline" value={reference} onChangeText={setReference} autoCapitalize="characters" placeholder="e.g. CL-261204-0930" />
        <Field label="Title" icon="create-outline" value={title} onChangeText={setTitle} placeholder="e.g. Crushed cartons — LHR air import" />
        <Field label="Customer (cargo owner)" icon="person-outline" value={customer} onChangeText={setCustomer} placeholder="e.g. Bright Electronics Ltd" />
        <Field label="Carrier" icon="business-outline" value={carrier} onChangeText={setCarrier} placeholder="Airline, haulier or shipping line" />
        <Field label="AWB / CMR / B/L number" icon="barcode-outline" value={transportDoc} onChangeText={setTransportDoc} autoCapitalize="characters" placeholder="e.g. 176-12345675" />
        <Field label="Amount claimed" icon="cash-outline" suffix={currency} value={claimed} onChangeText={setClaimed} keyboardType="decimal-pad" placeholder="e.g. 6,200" />
      </Card>

      <SectionHeader title="Shipment & rules" />
      <Card>
        <ClaimInputs value={form} onChange={setForm} currency={currency} />
        <Field label="Notes" icon="document-text-outline" value={notes} onChangeText={setNotes} multiline placeholder="What happened, who reported it, when photos were taken…" />
      </Card>

      <Notice tone="info">After you create the case you can add photo evidence straight from the camera or gallery.</Notice>

      <SectionHeader title="Deadlines preview" />
      <ResultView result={result} currency={currency} />
      <Button title="Create case" icon="checkmark-circle-outline" onPress={onSave} loading={saving} style={{ marginTop: space.sm }} />
    </Screen>
  );
}
