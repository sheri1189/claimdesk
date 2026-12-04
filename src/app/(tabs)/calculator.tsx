import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { ClaimInputs, emptyClaimForm, formToInput, parseNum, type ClaimFormState } from '../../components/ClaimInputs';
import { ResultView } from '../../components/ResultView';
import { Button, Card, Field, Header, IconButton, Screen, SectionHeader } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { listCalculations, saveCalculation, type SavedCalculation } from '../../lib/cases';
import { MODE_ICON, MODE_LABEL, modeColor } from '../../lib/meta';
import { calculateClaim, formatDate, type Convention } from '../../rules';
import { space, useTheme } from '../../theme';

export default function CalculatorScreen() {
  const { c } = useTheme();
  const { organization, session } = useAuth();
  const currency = organization?.base_currency ?? 'GBP';
  const [form, setForm] = useState<ClaimFormState>(emptyClaimForm);
  const [sdrText, setSdrText] = useState(organization?.sdr_rate ? String(organization.sdr_rate) : '');
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<SavedCalculation[]>([]);

  const sdrRate = parseNum(sdrText) ?? null;
  const input = useMemo(() => formToInput(form, sdrRate, currency), [form, sdrRate, currency]);
  const result = useMemo(() => calculateClaim(input), [input]);

  const loadHistory = useCallback(async () => {
    if (!organization) return;
    try {
      setHistory(await listCalculations(organization.id, 5));
    } catch {
      /* optional */
    }
  }, [organization]);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
      if (organization?.sdr_rate && !sdrText) setSdrText(String(organization.sdr_rate));
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loadHistory, organization?.sdr_rate]),
  );

  async function onSave() {
    if (!organization || !session) return;
    if (result.errors.length) return Alert.alert('Fix the inputs first', result.errors.join('\n'));
    setSaving(true);
    try {
      await saveCalculation({ organizationId: organization.id, userId: session.user.id, input, result });
      await loadHistory();
      Alert.alert('Saved', 'Calculation saved to your workspace.');
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <Header eyebrow="Instant check" title="Claim calculator" subtitle="Notice deadline, time bar and carrier liability limit." right={<IconButton icon="refresh" onPress={() => setForm(emptyClaimForm)} />} />

      <Card>
        <ClaimInputs value={form} onChange={setForm} currency={currency} />
        <Field
          label="SDR exchange rate"
          icon="swap-horizontal-outline"
          suffix={`${currency}/SDR`}
          value={sdrText}
          onChangeText={setSdrText}
          keyboardType="decimal-pad"
          placeholder="e.g. 1.05 (check imf.org)"
          hint="Set a default in Settings. ClaimDesk never guesses the rate."
        />
      </Card>

      <SectionHeader title="Result" />
      <ResultView result={result} currency={currency} />

      <Button title="Save calculation" icon="bookmark-outline" onPress={onSave} loading={saving} style={{ marginTop: space.sm }} />

      {history.length > 0 ? (
        <>
          <SectionHeader title="Recent calculations" />
          {history.map((h) => {
            const conv = h.convention as Convention;
            const tb = h.result.deadlines?.find((d) => d.kind === 'time_bar')?.date;
            return (
              <Card key={h.id} onPress={() => setForm({ ...emptyClaimForm, ...fromSaved(h) })} style={{ paddingVertical: space.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: c.cardAlt, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.border }}>
                    <MaterialCommunityIcons name={(MODE_ICON[conv] ?? 'calculator') as 'airplane'} size={19} color={MODE_ICON[conv] ? modeColor(conv, c) : c.muted} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: c.text }}>
                      {MODE_LABEL[conv] ?? h.convention} · {h.claim_type}
                    </Text>
                    <Text style={{ fontSize: 12, color: c.muted, marginTop: 2 }}>
                      Time bar {tb ? formatDate(tb) : '—'} · saved {formatDate(h.created_at.slice(0, 10))}
                    </Text>
                  </View>
                  <Text style={{ color: c.primary, fontWeight: '700', fontSize: 12 }}>Load</Text>
                </View>
              </Card>
            );
          })}
        </>
      ) : null}
    </Screen>
  );
}

function fromSaved(h: SavedCalculation): Partial<ClaimFormState> {
  const i = h.input;
  return {
    convention: i.convention,
    claimType: i.claimType,
    deliveryDate: i.deliveryDate ?? '',
    expectedDeliveryDate: i.expectedDeliveryDate ?? '',
    takeoverDate: i.takeoverDate ?? '',
    awareDate: i.awareDate ?? '',
    eventDate: i.eventDate ?? '',
    apparent: !!i.apparent,
    wilfulMisconduct: !!i.wilfulMisconduct,
    weightKg: i.weightKg !== undefined ? String(i.weightKg) : '',
    packages: i.packages !== undefined ? String(i.packages) : '',
    cargoValue: i.cargoValue !== undefined ? String(i.cargoValue) : '',
  };
}
