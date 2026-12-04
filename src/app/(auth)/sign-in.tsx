import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { AuthHero } from '../../components/AuthHero';
import { Button, ErrorBox, Field } from '../../components/ui';
import { supabase } from '../../lib/supabase';
import { radius, shadow, space, useTheme } from '../../theme';

export default function SignIn() {
  const { c, isDark } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit() {
    setError(null);
    if (!email.includes('@')) return setError('Please enter a valid email address.');
    if (password.length < 6) return setError('Password must be at least 6 characters.');
    setLoading(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    setLoading(false);
    if (err) setError(err.message === 'Invalid login credentials' ? 'Email or password is incorrect.' : err.message);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <AuthHero title="Welcome back" subtitle="Sign in to track claim deadlines and recover more for your customers." />
        <View style={{ marginHorizontal: space.lg, marginTop: -32, backgroundColor: c.card, borderRadius: radius.xl, padding: space.xl, borderWidth: 1, borderColor: c.border, ...shadow(c, isDark, 2) }}>
          <ErrorBox message={error} />
          <Field label="Work email" icon="mail-outline" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="you@yourforwarder.co.uk" />
          <Field label="Password" icon="lock-closed-outline" secure value={password} onChangeText={setPassword} autoComplete="password" placeholder="Enter your password" onSubmitEditing={onSubmit} returnKeyType="go" />
          <Button title="Sign in" icon="log-in-outline" onPress={onSubmit} loading={loading} style={{ marginTop: space.sm }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: space.xl }}>
          <Text style={{ color: c.muted }}>New to ClaimDesk? </Text>
          <Link href="/sign-up" style={{ color: c.primary, fontWeight: '800' }}>Create an account</Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
