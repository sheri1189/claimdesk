import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, Share, Text, View } from 'react-native';
import { casesCsv } from '../../lib/csv';
import { Avatar, Button, Card, Field, Header, Row, Screen, SectionHeader, ToggleRow } from '../../components/ui';
import { listCases } from '../../lib/cases';
import { ensurePermission, remindersEnabled, setRemindersEnabled, syncReminders } from '../../lib/reminders';
import { useAuth } from '../../lib/auth';
import { supabase } from '../../lib/supabase';
import { RULES_VERSION } from '../../rules';
import { radius, space, useTheme, type ThemeMode } from '../../theme';

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { value: 'light', label: 'Light', icon: 'sunny-outline' },
  { value: 'dark', label: 'Dark', icon: 'moon-outline' },
  { value: 'system', label: 'System', icon: 'phone-portrait-outline' },
];

export default function SettingsScreen() {
  const { c, mode, setMode } = useTheme();
  const { profile, organization, session, refresh, signOut } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [sdr, setSdr] = useState(organization?.sdr_rate ? String(organization.sdr_rate) : '');
  const [saving, setSaving] = useState(false);
  const [reminders, setReminders] = useState(true);
  const router = useRouter();

  useEffect(() => {
    remindersEnabled().then(setReminders);
  }, []);

  async function exportCsv() {
    if (!organization) return;
    try {
      const rows = await listCases(organization.id);
      if (!rows.length) return Alert.alert('Nothing to export', 'Create a case first.');
      await Share.share({ title: 'ClaimDesk cases.csv', message: casesCsv(rows) });
    } catch (e) {
      Alert.alert('Export failed', e instanceof Error ? e.message : '');
    }
  }

  async function toggleReminders(on: boolean) {
    if (on && !(await ensurePermission())) {
      return Alert.alert('Notifications are off', 'Allow notifications for ClaimDesk in your phone settings to get deadline reminders.');
    }
    setReminders(on);
    await setRemindersEnabled(on);
    if (on && organization) {
      try {
        await syncReminders(await listCases(organization.id));
      } catch {}
    }
  }

  useEffect(() => {
    setFullName(profile?.full_name ?? '');
    setSdr(organization?.sdr_rate ? String(organization.sdr_rate) : '');
  }, [profile?.full_name, organization?.sdr_rate]);

  async function onSave() {
    if (!profile || !organization) return;
    const rate = sdr.trim() === '' ? null : Number(sdr);
    if (rate !== null && !(rate > 0)) return Alert.alert('Invalid SDR rate', 'Enter a number greater than 0, or leave it empty.');
    setSaving(true);
    const [p, o] = await Promise.all([
      supabase.from('profiles').update({ full_name: fullName.trim() }).eq('id', profile.id),
      supabase.from('organizations').update({ sdr_rate: rate }).eq('id', organization.id),
    ]);
    setSaving(false);
    const err = p.error ?? o.error;
    if (err) return Alert.alert('Could not save', err.message);
    await refresh();
    Alert.alert('Saved', 'Your settings were updated.');
  }

  function confirmSignOut() {
    Alert.alert('Sign out?', 'You will need to sign in again to see your cases.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => signOut() },
    ]);
  }

  return (
    <Screen>
      <Header title="Settings" />

      {/* Profile card */}
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar name={profile?.full_name || session?.user.email || '?'} size={54} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.text, fontSize: 17, fontWeight: '800' }} numberOfLines={1}>
            {profile?.full_name || 'Your name'}
          </Text>
          <Text style={{ color: c.muted, fontSize: 13, marginTop: 2 }} numberOfLines={1}>
            {session?.user.email}
          </Text>
        </View>
      </Card>

      <SectionHeader title="Appearance" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {THEME_OPTIONS.map((o) => {
          const active = mode === o.value;
          return (
            <Pressable
              key={o.value}
              onPress={() => setMode(o.value)}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 16, borderRadius: radius.lg, borderWidth: 2, borderColor: active ? c.primary : c.border, backgroundColor: active ? c.primarySoft : c.card, gap: 8 }}
            >
              <Ionicons name={o.icon} size={24} color={active ? c.primary : c.muted} />
              <Text style={{ fontWeight: '700', color: active ? c.primary : c.textSoft }}>{o.label}</Text>
              {active ? <Ionicons name="checkmark-circle" size={16} color={c.primary} style={{ position: 'absolute', top: 8, right: 8 }} /> : null}
            </Pressable>
          );
        })}
      </View>

      <SectionHeader title="Workspace" />
      <Card style={{ paddingVertical: space.sm }}>
        <Row icon="business-outline" label="Company" value={organization?.name ?? '—'} />
        <Row icon="flag-outline" label="Country" value={organization?.country ?? '—'} />
        <Row icon="cash-outline" label="Currency" value={organization?.base_currency ?? '—'} last />
      </Card>

      <SectionHeader title="Workflow" />
      <Card style={{ paddingVertical: space.sm }}>
        <Pressable onPress={() => router.push('/team')}><Row icon="people-outline" label="Team & invites" value={<Ionicons name="chevron-forward" size={18} color={c.faint} />} /></Pressable>
        <Pressable onPress={() => router.push('/ledger')}><Row icon="wallet-outline" label="Recovery ledger" value={<Ionicons name="chevron-forward" size={18} color={c.faint} />} /></Pressable>
        <Pressable onPress={() => router.push('/carriers')}><Row icon="stats-chart-outline" label="Carrier scorecard" value={<Ionicons name="chevron-forward" size={18} color={c.faint} />} /></Pressable>
        <Pressable onPress={exportCsv}><Row icon="download-outline" label="Export cases (CSV)" value={<Ionicons name="share-outline" size={18} color={c.faint} />} last /></Pressable>
      </Card>
      <Card>
        <ToggleRow icon="notifications-outline" label="Deadline reminders" hint="9:00 reminders before notice deadlines, time bars and follow-ups. Stored on this phone." value={reminders} onChange={toggleReminders} />
      </Card>

      <SectionHeader title="Profile & defaults" />
      <Card>
        <Field label="Full name" icon="person-outline" value={fullName} onChangeText={setFullName} placeholder="e.g. Sarah Ahmed" />
        <Field
          label="Default SDR rate"
          icon="swap-horizontal-outline"
          suffix={`${organization?.base_currency ?? 'GBP'}/SDR`}
          value={sdr}
          onChangeText={setSdr}
          keyboardType="decimal-pad"
          placeholder="e.g. 1.05"
          hint="Owners/admins only. The SDR rate moves daily — update it regularly."
        />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title="IMF rates" variant="outline" icon="open-outline" size="sm" style={{ flex: 1 }} onPress={() => Linking.openURL('https://www.imf.org/external/np/fin/data/rms_sdrv.aspx')} />
          <Button title="Save" icon="save-outline" size="sm" style={{ flex: 1 }} onPress={onSave} loading={saving} />
        </View>
      </Card>

      <SectionHeader title="About" />
      <Card style={{ paddingVertical: space.sm }}>
        <Row icon="code-slash-outline" label="Rules version" value={RULES_VERSION} />
        <Row icon="globe-outline" label="Regimes" value="MC99 · CMR · HVR · BIFA" last />
      </Card>
      <Text style={{ color: c.faint, fontSize: 12, lineHeight: 18, marginBottom: space.lg }}>
        Montreal limit 26 SDR/kg from 28 Dec 2024. ClaimDesk is decision support only, not legal advice.
      </Text>

      <Button title="Sign out" variant="danger" icon="log-out-outline" onPress={confirmSignOut} />
    </Screen>
  );
}
