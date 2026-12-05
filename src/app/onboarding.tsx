import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { AuthHero } from '../components/AuthHero';
import { Button, ErrorBox, Field, Segmented } from '../components/ui';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { acceptInvite, myPendingInvites, type PendingInvite } from '../lib/workflow';
import { radius, shadow, space, useTheme } from '../theme';

const currencies = [
  { value: 'GBP', label: '£ GBP' },
  { value: 'EUR', label: '€ EUR' },
  { value: 'USD', label: '$ USD' },
  { value: 'AED', label: 'AED' },
];
const countries = [
  { value: 'GB', label: 'UK' },
  { value: 'AE', label: 'UAE' },
  { value: 'IE', label: 'Ireland' },
  { value: 'OTHER', label: 'Other' },
];

export default function Onboarding() {
  const { c, isDark } = useTheme();
  const { refresh, signOut, profile } = useAuth();
  const [name, setName] = useState('');
  const [country, setCountry] = useState('GB');
  const [currency, setCurrency] = useState('GBP');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const first = profile?.full_name?.split(' ')[0];
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [joining, setJoining] = useState<string | null>(null);

  useEffect(() => {
    myPendingInvites().then(setInvites);
  }, []);

  async function join(id: string) {
    setError(null);
    setJoining(id);
    try {
      await acceptInvite(id);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not join');
    } finally {
      setJoining(null);
    }
  }

  async function onSubmit() {
    setError(null);
    if (name.trim().length < 2) return setError('Please enter your company name.');
    setLoading(true);
    const { error: err } = await supabase.rpc('create_organization', { p_name: name.trim(), p_country: country, p_currency: currency });
    if (err) {
      setLoading(false);
      return setError(err.message);
    }
    await refresh();
    setLoading(false);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 }}>
        <AuthHero title={`Welcome${first ? ', ' + first : ''}!`} subtitle="Set up your company workspace. Your team’s claim cases will live here." />
        {invites.map((inv) => (
          <View key={inv.invite_id} style={{ marginHorizontal: space.lg, marginTop: -32, marginBottom: 40, backgroundColor: c.card, borderRadius: radius.xl, padding: space.xl, borderWidth: 2, borderColor: c.primary, ...shadow(c, isDark, 2) }}>
            <Text style={{ color: c.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1 }}>YOU'RE INVITED</Text>
            <Text style={{ color: c.text, fontSize: 19, fontWeight: '800', marginTop: 6 }}>{inv.organization_name}</Text>
            <Text style={{ color: c.muted, marginTop: 2, marginBottom: space.md }}>Join as {inv.role}</Text>
            <Button title="Join workspace" icon="enter-outline" onPress={() => join(inv.invite_id)} loading={joining === inv.invite_id} />
          </View>
        ))}
        {invites.length ? <Text style={{ textAlign: 'center', color: c.muted, marginTop: -24, marginBottom: 40, fontWeight: '700' }}>— or create your own workspace —</Text> : null}
        <View style={{ marginHorizontal: space.lg, marginTop: invites.length ? 0 : -32, backgroundColor: c.card, borderRadius: radius.xl, padding: space.xl, borderWidth: 1, borderColor: c.border, ...shadow(c, isDark, 2) }}>
          <ErrorBox message={error} />
          <Field label="Company name" icon="business-outline" value={name} onChangeText={setName} placeholder="e.g. Acme Freight Ltd" />
          <Segmented label="Country" options={countries} value={country} onChange={setCountry} />
          <Segmented label="Base currency" options={currencies} value={currency} onChange={setCurrency} />
          <Button title="Create workspace" icon="rocket-outline" onPress={onSubmit} loading={loading} style={{ marginTop: space.sm }} />
        </View>
        <Button title="Sign out" variant="ghost" icon="log-out-outline" onPress={signOut} style={{ marginTop: space.lg }} />
        <Text style={{ textAlign: 'center', color: c.faint, fontSize: 12 }}>Joining a company? Ask your admin to invite this email, then reopen the app.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
