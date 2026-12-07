import { useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Button, Card, ErrorBox, Field, Notice, Screen } from '../../components/ui';
import { extractClaim } from '../../lib/intakeAi';
import { space } from '../../theme';

export default function Intake() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function paste() {
    const t = await Clipboard.getStringAsync();
    if (t) setText(t);
  }

  async function run() {
    setError(null);
    if (text.trim().length < 20) return setError('Paste the claim email or message first (at least a few lines).');
    setBusy(true);
    try {
      const r = await extractClaim(text);
      router.replace({ pathname: '/case/new', params: { prefill: JSON.stringify(r) } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read the text');
      setBusy(false);
    }
  }

  return (
    <Screen edges={['bottom']}>
      <ErrorBox message={error} />
      <Notice tone="info">
        Paste a damage report or customer email. ClaimDesk fills the case form for you to check. Missing details stay empty, nothing is guessed.
      </Notice>
      <Card>
        <Field label="Email or message" value={text} onChangeText={setText} multiline placeholder="Paste here: AWB, carrier, delivery date, what was damaged, amounts…" style={{ minHeight: 220 }} />
        <Button title="Paste from clipboard" icon="clipboard-outline" variant="outline" size="sm" onPress={paste} />
      </Card>
      <Button title="Read and create case" icon="sparkles-outline" onPress={run} loading={busy} style={{ marginTop: space.md }} />
    </Screen>
  );
}
