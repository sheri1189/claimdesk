import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { AuthHero } from '../components/AuthHero';
import { Button, ErrorBox, Field, Segmented } from '../components/ui';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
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
        <View style={{ marginHorizontal: space.lg, marginTop: -32, backgroundColor: c.card, borderRadius: radius.xl, padding: space.xl, borderWidth: 1, borderColor: c.border, ...shadow(c, isDark, 2) }}>
          <ErrorBox message={error} />
          <Field label="Company name" icon="business-outline" value={name} onChangeText={setName} placeholder="e.g. Acme Freight Ltd" />
          <Segmented label="Country" options={countries} value={country} onChange={setCountry} />
          <Segmented label="Base currency" options={currencies} value={currency} onChange={setCurrency} />
          <Button title="Create workspace" icon="rocket-outline" onPress={onSubmit} loading={loading} style={{ marginTop: space.sm }} />
        </View>
        <Button title="Sign out" variant="ghost" icon="log-out-outline" onPress={signOut} style={{ marginTop: space.lg }} />
        <Text style={{ textAlign: 'center', color: c.faint, fontSize: 12 }}>You can invite teammates in a later version.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
