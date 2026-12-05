import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { CaseForm } from '../../../components/CaseForm';
import { ErrorBox, Loading, Screen } from '../../../components/ui';
import { useAuth } from '../../../lib/auth';
import { getCase, updateCase } from '../../../lib/cases';
import type { ClaimCase } from '../../../lib/types';

export default function EditCase() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { organization } = useAuth();
  const router = useRouter();
  const [item, setItem] = useState<ClaimCase | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    getCase(id)
      .then(setItem)
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load case'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Loading />;
  if (!item) return <Screen edges={['bottom']}><ErrorBox message={error ?? 'Case not found.'} /></Screen>;

  const sdrRate = organization?.sdr_rate ?? null;
  return (
    <CaseForm
      initial={item}
      currency={item.currency}
      sdrRate={sdrRate}
      submitLabel="Save changes"
      onSubmit={async (v) => {
        const i = v.input;
        await updateCase(
          item.id,
          {
            reference: v.reference,
            title: v.title,
            convention: i.convention,
            claim_type: i.claimType,
            customer_name: v.customer_name,
            carrier_name: v.carrier_name,
            transport_doc: v.transport_doc,
            delivery_date: i.deliveryDate ?? null,
            expected_delivery_date: i.expectedDeliveryDate ?? null,
            takeover_date: i.takeoverDate ?? null,
            aware_date: i.awareDate ?? null,
            event_date: i.eventDate ?? null,
            apparent: i.apparent ?? null,
            wilful_misconduct: !!i.wilfulMisconduct,
            weight_kg: i.weightKg ?? null,
            packages: i.packages ?? null,
            cargo_value: i.cargoValue ?? null,
            claimed_amount: v.claimed_amount,
            currency: item.currency,
            notes: v.notes,
          },
          sdrRate,
        );
        router.back();
      }}
    />
  );
}
