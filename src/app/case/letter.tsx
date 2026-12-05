import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { Alert, Share, View } from 'react-native';
import { Button, Card, ErrorBox, Field, Loading, Notice, Screen } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { getCase } from '../../lib/cases';
import { draftLetter, LETTER_KINDS, letterHtml } from '../../lib/letters';
import { deleteLetter, getLetter, saveLetter, type LetterKind } from '../../lib/workflow';
import { space } from '../../theme';

export default function LetterScreen() {
  const { caseId, kind: kindParam, letterId } = useLocalSearchParams<{ caseId: string; kind?: LetterKind; letterId?: string }>();
  const { organization, profile, session } = useAuth();
  const router = useRouter();
  const [kind, setKind] = useState<LetterKind>(kindParam ?? 'notice');
  const [recipient, setRecipient] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const saved = !!letterId;

  useEffect(() => {
    (async () => {
      try {
        if (letterId) {
          const l = await getLetter(letterId);
          if (!l) throw new Error('Letter not found');
          setKind(l.kind);
          setRecipient(l.recipient ?? '');
          setSubject(l.subject);
          setBody(l.body);
        } else if (caseId) {
          const c = await getCase(caseId);
          if (!c) throw new Error('Case not found');
          const d = draftLetter(kindParam ?? 'notice', c, organization, profile);
          setRecipient(c.carrier_name ?? '');
          setSubject(d.subject);
          setBody(d.body);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not load');
      } finally {
        setLoading(false);
      }
    })();
  }, [caseId, kindParam, letterId, organization, profile]);

  const title = LETTER_KINDS.find((k) => k.kind === kind)?.title ?? 'Letter';
  const text = `${subject}\n\n${body}`;

  async function copy() {
    await Clipboard.setStringAsync(text);
    Alert.alert('Copied', 'Paste it into your email.');
  }

  async function pdf() {
    setBusy('pdf');
    try {
      const { uri } = await Print.printToFileAsync({ html: letterHtml(subject, body, organization?.name ?? '') });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: subject, UTI: 'com.adobe.pdf' });
      else Alert.alert('PDF ready', uri);
    } catch (e) {
      Alert.alert('PDF failed', e instanceof Error ? e.message : '');
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    if (!caseId || !organization || !session) return;
    if (subject.trim().length < 3) return setError('Add a subject.');
    setBusy('save');
    try {
      await saveLetter({ caseId, organizationId: organization.id, userId: session.user.id, kind, recipient, subject, body });
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Did you run supabase/003_workflow.sql?');
    } finally {
      setBusy(null);
    }
  }

  function remove() {
    if (!letterId) return;
    Alert.alert('Delete this letter?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { try { await deleteLetter(letterId); router.back(); } catch (e) { Alert.alert('Could not delete', e instanceof Error ? e.message : ''); } } },
    ]);
  }

  if (loading) return <Loading />;
  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title }} />
      <ErrorBox message={error} />
      <Notice tone="warning">Draft only — check every fact, date and amount before sending. This is not legal advice.</Notice>
      <Card>
        <Field label="To" icon="business-outline" value={recipient} onChangeText={setRecipient} placeholder="Carrier / claims department" />
        <Field label="Subject" icon="text-outline" value={subject} onChangeText={setSubject} placeholder="Subject line" />
        <Field label="Letter" value={body} onChangeText={setBody} multiline style={{ minHeight: 320, textAlignVertical: 'top' }} />
      </Card>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title="Copy" icon="copy-outline" variant="outline" size="sm" style={{ flex: 1 }} onPress={copy} />
        <Button title="Share" icon="share-social-outline" variant="outline" size="sm" style={{ flex: 1 }} onPress={() => Share.share({ title: subject, message: text })} />
        <Button title="PDF" icon="document-outline" variant="outline" size="sm" style={{ flex: 1 }} onPress={pdf} loading={busy === 'pdf'} />
      </View>
      {saved ? (
        <Button title="Delete letter" icon="trash-outline" variant="danger" onPress={remove} style={{ marginTop: space.md }} />
      ) : (
        <Button title="Save to case" icon="save-outline" onPress={save} loading={busy === 'save'} style={{ marginTop: space.md }} />
      )}
    </Screen>
  );
}
