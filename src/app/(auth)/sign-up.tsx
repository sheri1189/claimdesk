import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { AuthHero } from '../../components/AuthHero';
import { Button, ErrorBox, Field, Notice, ProgressBar } from '../../components/ui';
import { supabase } from '../../lib/supabase';
import { radius, shadow, space, useTheme } from '../../theme';

function strength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}

export default function SignUp() {
  const { c, isDark } = useTheme();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkEmail, setCheckEmail] = useState(false);

  const st = strength(password);
  const stMeta = [
    { label: 'Too weak', color: c.danger },
    { label: 'Weak', color: c.danger },
    { label: 'Fair', color: c.warning },
    { label: 'Good', color: c.accent },
    { label: 'Strong', color: c.success },
  ][st];

  async function onSubmit() {
    setError(null);
    if (fullName.trim().length < 2) return setError('Please enter your full name.');
    if (!email.includes('@')) return setError('Please enter a valid email address.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    setLoading(true);
    const { data, error: err } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: { data: { full_name: fullName.trim() } },
    });
    setLoading(false);
    if (err) return setError(err.message);
    if (!data.session) setCheckEmail(true);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <AuthHero title="Create your account" subtitle="Set up ClaimDesk for your forwarding team in under a minute." />
        <View style={{ marginHorizontal: space.lg, marginTop: -32, backgroundColor: c.card, borderRadius: radius.xl, padding: space.xl, borderWidth: 1, borderColor: c.border, ...shadow(c, isDark, 2) }}>
          {checkEmail ? <Notice tone="success">Account created. Check your inbox to confirm your email, then sign in.</Notice> : null}
          <ErrorBox message={error} />
          <Field label="Full name" icon="person-outline" value={fullName} onChangeText={setFullName} autoComplete="name" placeholder="e.g. Sarah Ahmed" />
          <Field label="Work email" icon="mail-outline" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="you@yourforwarder.co.uk" />
          <Field label="Password" icon="lock-closed-outline" secure value={password} onChangeText={setPassword} autoComplete="new-password" placeholder="At least 8 characters" />
          {password.length > 0 ? (
            <View style={{ marginTop: -4, marginBottom: space.md }}>
              <ProgressBar value={Math.max(st, 1) / 4} color={stMeta.color} />
              <Text style={{ color: stMeta.color, fontSize: 12, fontWeight: '700', marginTop: 5 }}>{stMeta.label}</Text>
            </View>
          ) : null}
          <Button title="Create account" icon="person-add-outline" onPress={onSubmit} loading={loading} style={{ marginTop: space.sm }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: space.xl }}>
          <Text style={{ color: c.muted }}>Already have an account? </Text>
          <Link href="/sign-in" style={{ color: c.primary, fontWeight: '800' }}>Sign in</Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
