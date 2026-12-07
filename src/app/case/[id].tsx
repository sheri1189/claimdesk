import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { sharePdfFromHtml } from '../../lib/sharePdf';
import { ChasePlan } from '../../components/case/ChasePlan';
import { claimPackHtml } from '../../lib/pack';
import { myRole, type Role } from '../../lib/workflow';
import { Checklist } from '../../components/case/Checklist';
import { FollowUp } from '../../components/case/FollowUp';
import { Letters } from '../../components/case/Letters';
import { Payments } from '../../components/case/Payments';
import { Timeline } from '../../components/case/Timeline';
import { ResultView } from '../../components/ResultView';
import { Badge, Button, Card, EmptyState, ErrorBox, IconButton, Notice, Loading, Row, Screen, SectionHeader, tap } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { caseToInput, deleteCase, getCase, updateCaseStatus } from '../../lib/cases';
import { listActivity, listLetters, listPayments, type Activity, type Letter, type Payment } from '../../lib/workflow';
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
  const [activity, setActivity] = useState<Activity[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [letters, setLetters] = useState<Letter[]>([]);
  const [workflowMissing, setWorkflowMissing] = useState(false);
  const [role, setRole] = useState<Role | null>(null);
  const [packing, setPacking] = useState(false);

  useEffect(() => {
    if (organization) myRole(organization.id).then(setRole);
  }, [organization]);

  async function buildPack() {
    if (!item) return;
    setPacking(true);
    try {
      const html = claimPackHtml({ item, org: organization, sdrRate: organization?.sdr_rate ?? null, evidence, payments, letters, activity });
      await sharePdfFromHtml(html, `Claim-pack-${item.reference}`, `Claim pack ${item.reference}`);
    } catch (e) {
      Alert.alert('Could not build the pack', e instanceof Error ? e.message : '');
    } finally {
      setPacking(false);
    }
  }
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [uploading, setUploading] = useState(false);
  const [viewer, setViewer] = useState<Evidence | null>(null);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const x = await getCase(id);
      setItem(x);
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

  const loadWorkflow = useCallback(async () => {
    if (!id) return;
    try {
      const [a, p, l] = await Promise.all([listActivity(id), listPayments(id), listLetters(id)]);
      setActivity(a);
      setPayments(p);
      setLetters(l);
      setWorkflowMissing(false);
    } catch {
      setWorkflowMissing(true);
    }
  }, [id]);

  /** Case row + timeline change together (triggers write activity). */
  const reloadAll = useCallback(async () => {
    await Promise.all([load(), loadWorkflow()]);
  }, [load, loadWorkflow]);

  useEffect(() => {
    loadEvidence();
  }, [loadEvidence]);

  // Reload when coming back from edit / letter screens
  useFocusEffect(
    useCallback(() => {
      reloadAll();
    }, [reloadAll]),
  );

  const result = useMemo(() => (item ? calculateClaim(caseToInput(item, organization?.sdr_rate ?? null)) : null), [item, organization?.sdr_rate]);

  async function setStatus(s: CaseStatus) {
    if (!item || item.status === s) return;
    const prev = item.status;
    setItem({ ...item, status: s });
    try {
      await updateCaseStatus(item.id, s);
      loadWorkflow();
    } catch (e) {
      setItem({ ...item, status: prev });
      Alert.alert('Could not update', e instanceof Error ? e.message : '');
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
      loadWorkflow();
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
  const thumb = (width - space.lg * 2 - space.lg * 2 - 16) / 3;

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen
        options={{
          title: item.reference,
          headerRight: () => <IconButton icon="create-outline" onPress={() => router.push({ pathname: '/case/edit/[id]', params: { id: item.id } })} />,
        }}
      />
      {workflowMissing ? <Notice tone="warning">Timeline, letters and payments need supabase/003_workflow.sql. Run it in the Supabase SQL Editor.</Notice> : null}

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

      {/* Suggested next step */}
      <View style={{ marginTop: space.lg }}>
        <ChasePlan item={item} letters={letters} onChange={reloadAll} />
      </View>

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

      {/* Follow-up */}
      <SectionHeader title="Follow-up" />
      <FollowUp caseId={item.id} value={item.next_follow_up} onChange={reloadAll} />

      {/* Evidence checklist */}
      <SectionHeader title="Evidence checklist" />
      <Checklist item={item} />

      {/* Letters */}
      <SectionHeader title="Letters" />
      <Letters caseId={item.id} letters={letters} />

      {/* Recovery ledger */}
      <SectionHeader title="Recovery" />
      {organization && session ? (
        <Payments item={item} payments={payments} organizationId={organization.id} userId={session.user.id} onChange={reloadAll} />
      ) : null}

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

      <SectionHeader title="Activity" />
      {organization && session ? (
        <Timeline items={activity} caseId={item.id} organizationId={organization.id} userId={session.user.id} onChange={loadWorkflow} />
      ) : null}

      <Button title="Edit case" variant="outline" icon="create-outline" onPress={() => router.push({ pathname: '/case/edit/[id]', params: { id: item.id } })} style={{ marginTop: space.lg }} />
      <Button title="Claim pack (PDF)" icon="albums-outline" onPress={buildPack} loading={packing} style={{ marginTop: space.sm }} />
      {role === 'owner' || role === 'admin' ? (
        <Button title="Delete case" variant="danger" icon="trash-outline" onPress={confirmDelete} style={{ marginTop: space.sm }} />
      ) : null}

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
