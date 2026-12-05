import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { type Activity, type ActivityKind, addNote, deleteNote } from '../../lib/workflow';
import { formatDate } from '../../rules';
import { radius, space, useTheme, type Colors } from '../../theme';
import { Card, EmptyState, IconButton } from '../ui';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function kindMeta(k: ActivityKind, c: Colors): { icon: IconName; color: string; soft: string } {
  switch (k) {
    case 'created': return { icon: 'sparkles-outline', color: c.primary, soft: c.primarySoft };
    case 'status': return { icon: 'swap-horizontal-outline', color: c.violet, soft: c.violetSoft };
    case 'note': return { icon: 'chatbubble-ellipses-outline', color: c.text, soft: c.cardAlt };
    case 'evidence': return { icon: 'camera-outline', color: c.accent, soft: c.accentSoft };
    case 'letter': return { icon: 'mail-outline', color: c.primary, soft: c.primarySoft };
    case 'payment': return { icon: 'cash-outline', color: c.success, soft: c.successSoft };
    case 'follow_up': return { icon: 'alarm-outline', color: c.warning, soft: c.warningSoft };
    default: return { icon: 'create-outline', color: c.muted, soft: c.cardAlt };
  }
}

function when(iso: string) {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${formatDate(iso.slice(0, 10))} · ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function Timeline(props: { items: Activity[]; caseId: string; organizationId: string; userId: string; onChange: () => void }) {
  const { c } = useTheme();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const list = showAll ? props.items : props.items.slice(0, 8);

  async function post() {
    if (text.trim().length < 2) return;
    setBusy(true);
    try {
      await addNote({ caseId: props.caseId, organizationId: props.organizationId, userId: props.userId, text });
      setText('');
      props.onChange();
    } catch (e) {
      Alert.alert('Note not added', e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
    }
  }

  function remove(a: Activity) {
    Alert.alert('Delete note?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { try { await deleteNote(a.id); props.onChange(); } catch (e) { Alert.alert('Could not delete', e instanceof Error ? e.message : ''); } } },
    ]);
  }

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginBottom: space.md }}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Add a note — call with carrier, email sent…"
          placeholderTextColor={c.faint}
          multiline
          style={{ flex: 1, minHeight: 44, maxHeight: 120, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.input, color: c.text, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14.5 }}
        />
        <IconButton icon={busy ? 'hourglass-outline' : 'send'} tone="primary" onPress={post} size={44} />
      </View>
      {props.items.length === 0 ? (
        <EmptyState icon="time-outline" title="No activity yet" text="Status changes, photos, letters and payments will appear here." />
      ) : (
        list.map((a, i) => {
          const m = kindMeta(a.kind, c);
          const last = i === list.length - 1;
          return (
            <View key={a.id} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ alignItems: 'center' }}>
                <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: m.soft, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={m.icon} size={15} color={m.color} />
                </View>
                {!last ? <View style={{ width: 2, flex: 1, backgroundColor: c.border, marginVertical: 2 }} /> : null}
              </View>
              <View style={{ flex: 1, paddingBottom: last ? 0 : 14 }}>
                <Text style={{ color: c.text, fontSize: 14, lineHeight: 20, fontWeight: a.kind === 'note' ? '500' : '600' }}>{a.message}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
                  <Text style={{ color: c.faint, fontSize: 11.5 }}>{when(a.created_at)}</Text>
                  {a.kind === 'note' && a.created_by === props.userId ? (
                    <Pressable hitSlop={8} onPress={() => remove(a)}>
                      <Text style={{ color: c.danger, fontSize: 11.5, fontWeight: '700' }}>Delete</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </View>
          );
        })
      )}
      {props.items.length > 8 ? (
        <Pressable onPress={() => setShowAll(!showAll)} style={{ marginTop: space.sm }}>
          <Text style={{ color: c.primary, fontWeight: '700', textAlign: 'center' }}>{showAll ? 'Show less' : `Show all ${props.items.length}`}</Text>
        </Pressable>
      ) : null}
    </Card>
  );
}
