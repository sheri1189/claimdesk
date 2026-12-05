import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { setChecklist } from '../../lib/cases';
import { checklistFor, checklistProgress } from '../../lib/checklist';
import type { ClaimCase } from '../../lib/types';
import { space, useTheme } from '../../theme';
import { Card, ProgressBar, tap } from '../ui';

export function Checklist({ item }: { item: ClaimCase }) {
  const { c } = useTheme();
  const [state, setState] = useState<Record<string, boolean>>(item.checklist ?? {});
  useEffect(() => setState(item.checklist ?? {}), [item.checklist]);
  const items = checklistFor(item.convention, item.claim_type);
  const prog = checklistProgress(items, state);

  async function toggle(key: string) {
    tap();
    const prev = state;
    const next = { ...state, [key]: !state[key] };
    setState(next);
    try {
      await setChecklist(item.id, next);
    } catch (e) {
      setState(prev);
      Alert.alert('Not saved', e instanceof Error ? e.message : 'Did you run supabase/003_workflow.sql?');
    }
  }

  const color = prog.pct === 1 ? c.success : prog.pct >= 0.5 ? c.primary : c.warning;
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
        <Text style={{ color: c.text, fontWeight: '800' }}>{prog.done} of {prog.total} ready</Text>
        <Text style={{ color, fontWeight: '800' }}>{Math.round(prog.pct * 100)}%</Text>
      </View>
      <ProgressBar value={prog.pct} color={color} />
      <View style={{ marginTop: space.md }}>
        {items.map((it) => {
          const on = !!state[it.key];
          return (
            <Pressable key={it.key} onPress={() => toggle(it.key)} style={{ flexDirection: 'row', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: c.border }}>
              <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? c.success : c.faint} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: on ? c.muted : c.text, fontSize: 14.5, fontWeight: '600', textDecorationLine: on ? 'line-through' : 'none' }}>{it.label}</Text>
                {it.hint ? <Text style={{ color: c.faint, fontSize: 12, marginTop: 1 }}>{it.hint}</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}
