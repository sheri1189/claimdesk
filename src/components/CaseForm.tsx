import { Ionicons } from '@expo/vector-icons';
import type { ImagePickerAsset } from 'expo-image-picker';
import { useMemo, useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { pickPhoto } from '../lib/evidence';
import type { ClaimCase } from '../lib/types';
import { calculateClaim, type ClaimInput } from '../rules';
import { space, useTheme } from '../theme';
import { caseToForm, ClaimInputs, emptyClaimForm, formToInput, parseNum, type ClaimFormState } from './ClaimInputs';
import { ResultView } from './ResultView';
import { Button, Card, ErrorBox, Field, Notice, Screen, SectionHeader } from './ui';

export interface CaseFormValues {
  reference: string;
  title: string;
  customer_name: string;
  carrier_name: string;
  transport_doc: string;
  claimed_amount: number | null;
  notes: string;
  input: ClaimInput;
}

function defaultRef() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `CL-${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

const MAX_PHOTOS = 8;

export function CaseForm(props: {
  initial?: ClaimCase | null;
  currency: string;
  sdrRate: number | null;
  submitLabel: string;
  allowPhotos?: boolean;
  progress?: string | null;
  onSubmit: (values: CaseFormValues, photos: ImagePickerAsset[]) => Promise<void>;
}) {
  const { c } = useTheme();
  const init = props.initial;
  const [reference, setReference] = useState(init?.reference ?? defaultRef());
  const [title, setTitle] = useState(init?.title ?? '');
  const [customer, setCustomer] = useState(init?.customer_name ?? '');
  const [carrier, setCarrier] = useState(init?.carrier_name ?? '');
  const [transportDoc, setTransportDoc] = useState(init?.transport_doc ?? '');
  const [claimed, setClaimed] = useState(init?.claimed_amount != null ? String(init.claimed_amount) : '');
  const [notes, setNotes] = useState(init?.notes ?? '');
  const [form, setForm] = useState<ClaimFormState>(init ? caseToForm(init) : emptyClaimForm);
  const [photos, setPhotos] = useState<ImagePickerAsset[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const input = useMemo(() => formToInput(form, props.sdrRate, props.currency), [form, props.sdrRate, props.currency]);
  const result = useMemo(() => calculateClaim(input), [input]);

  async function addPhoto(source: 'camera' | 'library') {
    if (photos.length >= MAX_PHOTOS) return Alert.alert('Photo limit', `Add up to ${MAX_PHOTOS} photos here. You can add more from the case page.`);
    try {
      const a = await pickPhoto(source);
      if (a) setPhotos((p) => [...p, a]);
    } catch (e) {
      Alert.alert('Photo not added', e instanceof Error ? e.message : '');
    }
  }

  async function submit() {
    setError(null);
    if (reference.trim().length < 2) return setError('Add a case reference.');
    if (title.trim().length < 3) return setError('Add a short title, e.g. "Crushed cartons — LHR import".');
    if (result.errors.length) return setError(result.errors.join('\n'));
    setSaving(true);
    try {
      await props.onSubmit(
        { reference, title, customer_name: customer, carrier_name: carrier, transport_doc: transportDoc, claimed_amount: parseNum(claimed) ?? null, notes, input },
        photos,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the case');
    } finally {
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
        <Field label="Amount claimed" icon="cash-outline" suffix={props.currency} value={claimed} onChangeText={setClaimed} keyboardType="decimal-pad" placeholder="e.g. 6,200" />
      </Card>

      {props.allowPhotos ? (
        <>
          <SectionHeader title={`Photo evidence${photos.length ? ` (${photos.length})` : ''}`} />
          <Card>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button title="Take photo" icon="camera-outline" size="sm" style={{ flex: 1 }} onPress={() => addPhoto('camera')} disabled={saving} />
              <Button title="Gallery" icon="images-outline" variant="secondary" size="sm" style={{ flex: 1 }} onPress={() => addPhoto('library')} disabled={saving} />
            </View>
            {photos.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: space.md }}>
                {photos.map((p, i) => (
                  <View key={p.uri + i} style={{ width: 76, height: 76, borderRadius: 12, overflow: 'hidden', backgroundColor: c.cardAlt }}>
                    <Image source={{ uri: p.uri }} style={{ width: '100%', height: '100%' }} />
                    <Pressable
                      hitSlop={8}
                      onPress={() => setPhotos((x) => x.filter((_, j) => j !== i))}
                      style={{ position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Ionicons name="close" size={14} color="#fff" />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={{ color: c.muted, fontSize: 13, marginTop: space.md, lineHeight: 19 }}>
                Snap the damage now, while the goods are in front of you: outer packaging, labels, seals and the goods themselves.
              </Text>
            )}
          </Card>
        </>
      ) : null}

      <SectionHeader title="Shipment & rules" />
      <Card>
        <ClaimInputs value={form} onChange={setForm} currency={props.currency} />
        <Field label="Notes" icon="document-text-outline" value={notes} onChangeText={setNotes} multiline placeholder="What happened, who reported it, when photos were taken…" />
      </Card>

      {init ? <Notice tone="info">Saving recalculates the notice deadline, time bar and liability limit.</Notice> : null}

      <SectionHeader title="Deadlines preview" />
      <ResultView result={result} currency={props.currency} />
      {props.progress ? <Notice tone="info">{props.progress}</Notice> : null}
      <Button title={props.submitLabel} icon="checkmark-circle-outline" onPress={submit} loading={saving} style={{ marginTop: space.sm }} />
    </Screen>
  );
}
