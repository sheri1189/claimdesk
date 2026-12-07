import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import type { IntakeResult } from '../../lib/intake';
import { Alert } from 'react-native';
import { CaseForm } from '../../components/CaseForm';
import { useAuth } from '../../lib/auth';
import { createCase } from '../../lib/cases';
import { uploadEvidence } from '../../lib/evidence';

export default function NewCase() {
  const { organization, session } = useAuth();
  const router = useRouter();
  const [progress, setProgress] = useState<string | null>(null);
  const currency = organization?.base_currency ?? 'GBP';
  const sdrRate = organization?.sdr_rate ?? null;

  const { prefill } = useLocalSearchParams<{ prefill?: string }>();
  const pre = useMemo<IntakeResult | null>(() => {
    if (!prefill) return null;
    try {
      return JSON.parse(prefill) as IntakeResult;
    } catch {
      return null;
    }
  }, [prefill]);

  return (
    <CaseForm
      prefill={pre}
      currency={currency}
      sdrRate={sdrRate}
      submitLabel="Create case"
      allowPhotos
      progress={progress}
      onSubmit={async (v, photos) => {
        if (!organization || !session) return;
        const i = v.input;
        const created = await createCase(
          {
            organization_id: organization.id,
            reference: v.reference,
            title: v.title,
            convention: i.convention,
            claim_type: i.claimType,
            status: 'open',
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
            recovered_amount: null,
            currency,
            notes: v.notes,
            created_by: session.user.id,
          },
          sdrRate,
        );

        // Case is saved first, so a failed photo never loses the case.
        let failed = 0;
        for (let n = 0; n < photos.length; n++) {
          setProgress(`Uploading photo ${n + 1} of ${photos.length}…`);
          try {
            await uploadEvidence({ organizationId: organization.id, caseId: created.id, userId: session.user.id, asset: photos[n] });
          } catch {
            failed++;
          }
        }
        setProgress(null);
        if (failed) Alert.alert('Case created', `${failed} photo${failed > 1 ? 's' : ''} could not be uploaded. You can add them again from the case page.`);
        router.replace({ pathname: '/case/[id]', params: { id: created.id } });
      }}
    />
  );
}
