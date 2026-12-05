import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { setFollowUp } from '../../lib/cases';
import { addDays, daysBetween, formatDate, isValidISODate, todayISO } from '../../rules';
import { space, useTheme } from '../../theme';
import { Card, Chip, DateField } from '../ui';

export function FollowUp({ caseId, value, onChange }: { caseId: string; value: string | null; onChange: () => void }) {
  const { c } = useTheme();
  const [custom, setCustom] = useState('');
  const today = todayISO();

  async function save(date: string | null) {
    try {
      await setFollowUp(caseId, date);
      setCustom('');
      onChange();
    } catch (e) {
      Alert.alert('Not saved', e instanceof Error ? e.message : 'Did you run supabase/003_workflow.sql?');
    }
  }

  const days = value ? daysBetween(today, value) : null;
  const tone = days == null ? c.muted : days < 0 ? c.danger : days === 0 ? c.warning : c.primary;
  return (
    <Card>
      <Text style={{ color: c.muted, fontSize: 12.5, fontWeight: '700' }}>NEXT FOLLOW-UP</Text>
      <Text style={{ color: tone, fontSize: 20, fontWeight: '800', marginTop: 4 }}>
        {value ? `${formatDate(value)}  ·  ${days! < 0 ? `${-days!}d overdue` : days === 0 ? 'today' : `in ${days}d`}` : 'Not set'}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: space.md }}>
        <Chip label="+3 days" icon="alarm-outline" onPress={() => save(addDays(today, 3))} />
        <Chip label="+7 days" icon="alarm-outline" onPress={() => save(addDays(today, 7))} />
        <Chip label="+14 days" icon="alarm-outline" onPress={() => save(addDays(today, 14))} />
        {value ? <Chip label="Clear" icon="close-circle-outline" onPress={() => save(null)} /> : null}
      </View>
      <View style={{ marginTop: space.md }}>
        <DateField label="Or pick a date" value={custom} onChange={(v) => { setCustom(v); if (isValidISODate(v) && v >= today) save(v); }} hint="YYYY-MM-DD. You get a reminder at 9:00 on the day." />
      </View>
    </Card>
  );
}
