import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { parseNum } from '../../components/ClaimInputs';
import { RingGauge } from '../../components/charts';
import { ResultView } from '../../components/ResultView';
import { Badge, Button, Card, EmptyState, ErrorBox, Field, IconButton, Loading, Row, Screen, SectionHeader, tap } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { caseToInput, deleteCase, getCase, updateCaseAmounts, updateCaseStatus } from '../../lib/cases';
import { deleteEvidence, listEvidence, pickPhoto, uploadEvidence, type Evidence } from '../../lib/evidence';
import { MODE_ICON, MODE_LABEL, modeColor, money, statusMeta, STATUS_ORDER } from '../../lib/meta';
import type { CaseStatus, ClaimCase } from '../../lib/types';
import { calculateClaim, CONVENTIONS, formatDate } from '../../rules';
import { radius, space, useTheme } from '../../theme';

export default function CaseDetail() {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { organization, session } = useAuth();
  const router = useRouter();
  const [item, setItem] = useState<ClaimCase | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [claimed, setClaimed] = useState('');
  const [recovered, setRecovered] = useState('');
  const [savingAmounts, setSavingAmounts] = useState(false);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [uploading, setUploading] = useState(false);
  const [viewer, setViewer] = useState<Evidence | null>(null);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const x = await getCase(id);
      setItem(x);
      setClaimed(x?.claimed_amount != null ? String(x.claimed_amount) : '');
      setRecovered(x?.recovered_amount != null ? String(x.recovered_amount) : '');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load case');
    } finally {
      setLoading(false);
    }
  }, [id]);

  const loadEvidence = useCallback(async () => {
    if (!id) return;
    try {
      setEvidenceError(null);
      setEvidence(await listEvidence(id));
    } catch (e) {
      setEvidenceError(e instanceof Error ? e.message : 'Could not load photos. Did you run supabase/002_evidence.sql?');
    }
  }, [id]);

  useEffect(() => {
    load();
    loadEvidence();
  }, [load, loadEvidence]);

  const result = useMemo(() => (item ? calculateClaim(caseToInput(item, organization?.sdr_rate ?? null)) : null), [item, organization?.sdr_rate]);

  async function setStatus(s: CaseStatus) {
    if (!item || item.status === s) return;
    const prev = item.status;
    setItem({ ...item, status: s });
    try {
      await updateCaseStatus(item.id, s);
    } catch (e) {
      setItem({ ...item, status: prev });
      Alert.alert('Could not update', e instanceof Error ? e.message : '');
    }
  }

  async function saveAmounts() {
    if (!item) return;
    setSavingAmounts(true);
    try {
      await updateCaseAmounts(item.id, parseNum(claimed) ?? null, parseNum(recovered) ?? null);
      await load();
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : '');
    } finally {
      setSavingAmounts(false);
    }
  }

  async function addPhoto(source: 'camera' | 'library') {
    if (!item || !organization || !session) return;
    try {
      const asset = await pickPhoto(source);
      if (!asset) return;
      setUploading(true);
      await uploadEvidence({ organizationId: organization.id, caseId: item.id, userId: session.user.id, asset });
      await loadEvidence();
    } catch (e) {
      Alert.alert('Photo not added', e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setUploading(false);
    }
  }

  function removePhoto(e: Evidence) {
    Alert.alert('Delete this photo?', 'It will be removed for everyone in your workspace.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteEvidence(e);
            setViewer(null);
            await loadEvidence();
          } catch (err) {
            Alert.alert('Could not delete', err instanceof Error ? err.message : '');
          }
        },
      },
    ]);
  }

  function confirmDelete() {
    if (!item) return;
    Alert.alert('Delete case?', 'Only workspace owners/admins can delete. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteCase(item.id);
            router.back();
          } catch (e) {
            Alert.alert('Could not delete', e instanceof Error ? e.message : '');
          }
        },
      },
    ]);
  }

  if (loading) return <Loading />;
  if (!item || !result) {
    return (
      <Screen edges={['bottom']}>
        <ErrorBox message={error ?? 'Case not found, or you do not have access to it.'} />
      </Screen>
    );
  }

  const conv = CONVENTIONS[item.convention];
  const sm = statusMeta(item.status, c);
  const mc = modeColor(item.convention, c);
  const recRate = item.claimed_amount ? Math.min(1, (item.recovered_amount ?? 0) / item.claimed_amount) : 0;
  const thumb = (width - space.lg * 2 - space.lg * 2 - 16) / 3;

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: item.reference }} />

      {/* Header card */}
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 50, height: 50, borderRadius: 16, backgroundColor: c.cardAlt, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center' }}>
            <MaterialCommunityIcons name={MODE_ICON[item.convention] as 'airplane'} size={26} color={mc} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.muted, fontSize: 12, fontWeight: '700' }}>
              {MODE_LABEL[item.convention].toUpperCase()} · {item.claim_type.toUpperCase()}
            </Text>
            <Text style={{ color: c.text, fontSize: 19, fontWeight: '800', marginTop: 2, letterSpacing: -0.3 }}>{item.title}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
          <Badge text={sm.label} color={sm.color} soft={sm.soft} icon={sm.icon as 'radio-button-on'} />
          <Badge text={conv.short} color={mc} soft={c.cardAlt} icon="book-outline" />
          {evidence.length ? <Badge text={`${evidence.length} photo${evidence.length > 1 ? 's' : ''}`} color={c.accent} soft={c.accentSoft} icon="images-outline" /> : null}
        </View>
      </Card>

      {/* Status stepper */}
      <SectionHeader title="Status" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
        {STATUS_ORDER.map((s) => {
          const m = statusMeta(s, c);
          const active = item.status === s;
          return (
            <Pressable
              key={s}
              onPress={() => {
                tap();
                setStatus(s);
              }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 13, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: active ? m.color : c.card, borderWidth: 1, borderColor: active ? m.color : c.border }}
            >
              <Ionicons name={m.icon as 'radio-button-on'} size={15} color={active ? '#fff' : m.color} />
              <Text style={{ fontSize: 13, fontWeight: '700', color: active ? '#fff' : c.textSoft }}>{m.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Evidence */}
      <SectionHeader title="Photo evidence" />
      <Card>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title="Take photo" icon="camera-outline" size="sm" style={{ flex: 1 }} onPress={() => addPhoto('camera')} disabled={uploading} />
          <Button title="Gallery" icon="images-outline" variant="secondary" size="sm" style={{ flex: 1 }} onPress={() => addPhoto('library')} disabled={uploading} />
        </View>
        {uploading ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: space.md }}>
            <ActivityIndicator color={c.primary} />
            <Text style={{ color: c.muted }}>Uploading photo…</Text>
          </View>
        ) : null}
        {evidenceError ? <View style={{ marginTop: space.md }}><ErrorBox message={evidenceError} /></View> : null}
        {evidence.length === 0 && !uploading && !evidenceError ? (
          <EmptyState icon="camera-outline" title="No photos yet" text="Snap damaged packaging, labels and seals. Photo proof makes claims much harder to reject." />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: space.md }}>
            {evidence.map((e) => (
              <Pressable key={e.id} onPress={() => setViewer(e)} style={{ width: thumb, height: thumb, borderRadius: 12, overflow: 'hidden', backgroundColor: c.cardAlt }}>
                {e.url ? <Image source={{ uri: e.url }} style={{ width: '100%', height: '100%' }} /> : <Ionicons name="image-outline" size={28} color={c.faint} style={{ margin: 'auto' }} />}
              </Pressable>
            ))}
          </View>
        )}
      </Card>

      {/* Deadlines */}
      <SectionHeader title="Deadlines & limit" />
      <ResultView result={result} currency={item.currency} />

      {/* Recovery */}
      <SectionHeader title="Recovery" />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, marginBottom: space.lg }}>
          <RingGauge value={recRate} color={c.success} label="RECOVERED" />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={{ color: c.muted, fontSize: 12.5 }}>Claimed</Text>
            <Text style={{ color: c.text, fontSize: 20, fontWeight: '800' }}>{money(item.claimed_amount, item.currency)}</Text>
            <Text style={{ color: c.muted, fontSize: 12.5 }}>Recovered</Text>
            <Text style={{ color: c.success, fontSize: 20, fontWeight: '800' }}>{money(item.recovered_amount ?? 0, item.currency)}</Text>
          </View>
        </View>
        <Field label="Amount claimed" icon="cash-outline" suffix={item.currency} value={claimed} onChangeText={setClaimed} keyboardType="decimal-pad" placeholder="e.g. 6,200" />
        <Field label="Amount recovered" icon="trending-up" suffix={item.currency} value={recovered} onChangeText={setRecovered} keyboardType="decimal-pad" placeholder="e.g. 4,900" />
        <Button title="Save amounts" icon="save-outline" variant="secondary" onPress={saveAmounts} loading={savingAmounts} />
      </Card>

      {/* Shipment */}
      <SectionHeader title="Shipment details" />
      <Card style={{ paddingVertical: space.sm }}>
        <Row icon="book-outline" label="Regime" value={conv.name} />
        <Row icon="person-outline" label="Customer" value={item.customer_name ?? '—'} />
        <Row icon="business-outline" label="Carrier" value={item.carrier_name ?? '—'} />
        <Row icon="barcode-outline" label="Transport doc" value={item.transport_doc ?? '—'} />
        {item.delivery_date ? <Row icon="calendar-outline" label="Delivered / received" value={formatDate(item.delivery_date)} /> : null}
        {item.expected_delivery_date ? <Row icon="calendar-outline" label="Expected delivery" value={formatDate(item.expected_delivery_date)} /> : null}
        {item.takeover_date ? <Row icon="calendar-outline" label="Taken over" value={formatDate(item.takeover_date)} /> : null}
        {item.aware_date ? <Row icon="calendar-outline" label="Aware date" value={formatDate(item.aware_date)} /> : null}
        {item.event_date ? <Row icon="calendar-outline" label="Event date" value={formatDate(item.event_date)} /> : null}
        {item.apparent !== null ? <Row icon="eye-outline" label="Visible at delivery" value={item.apparent ? 'Yes' : 'No'} /> : null}
        {item.weight_kg !== null ? <Row icon="barbell-outline" label="Weight affected" value={`${item.weight_kg} kg`} /> : null}
        {item.packages !== null ? <Row icon="cube-outline" label="Packages" value={String(item.packages)} /> : null}
        {item.cargo_value !== null ? <Row icon="cash-outline" label="Cargo value" value={money(item.cargo_value, item.currency)} /> : null}
        <Row icon="time-outline" label="Created" value={formatDate(item.created_at.slice(0, 10))} last />
      </Card>
      {item.notes ? (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
            <Ionicons name="document-text-outline" size={16} color={c.muted} />
            <Text style={{ color: c.muted, fontWeight: '700', fontSize: 12.5 }}>NOTES</Text>
          </View>
          <Text style={{ fontSize: 14.5, color: c.text, lineHeight: 21 }}>{item.notes}</Text>
        </Card>
      ) : null}

      <Button title="Delete case" variant="danger" icon="trash-outline" onPress={confirmDelete} style={{ marginTop: space.lg }} />

      {/* Full-screen photo viewer */}
      <Modal visible={!!viewer} transparent animationType="fade" onRequestClose={() => setViewer(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.94)' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: space.lg }}>
            <IconButton icon="close" onPress={() => setViewer(null)} />
            {viewer ? <IconButton icon="trash-outline" tone="danger" onPress={() => removePhoto(viewer)} /> : null}
          </View>
          {viewer?.url ? <Image source={{ uri: viewer.url }} style={{ flex: 1 }} resizeMode="contain" /> : null}
          {viewer ? (
            <Text style={{ color: '#bbb', textAlign: 'center', padding: space.lg }}>Added {formatDate(viewer.created_at.slice(0, 10))}</Text>
          ) : null}
        </SafeAreaView>
      </Modal>
    </Screen>
  );
}
