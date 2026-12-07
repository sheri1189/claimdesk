import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Alert, Text, View } from 'react-native';
import { setFollowUp } from '../../lib/cases';
import { nextChaseStep } from '../../lib/chase';
import type { ClaimCase } from '../../lib/types';
import type { Letter } from '../../lib/workflow';
import { formatDate, todayISO } from '../../rules';
import { space, useTheme } from '../../theme';
import { Button, Card } from '../ui';

export function ChasePlan({ item, letters, onChange }: { item: ClaimCase; letters: Letter[]; onChange: () => void }) {
  const { c } = useTheme();
  const router = useRouter();
  const step = nextChaseStep({
    status: item.status,
    today: todayISO(),
    createdOn: item.created_at.slice(0, 10),
    timeBarDate: item.time_bar_date,
    noticeDeadline: item.notice_deadline,
    nextFollowUp: item.next_follow_up,
    letters: letters.map((l) => ({ kind: l.kind, date: l.created_at.slice(0, 10) })),
  });
  if (!step) return null;

  const tone = step.urgency === 'now' ? c.danger : step.urgency === 'soon' ? c.warning : c.primary;
  const soft = step.urgency === 'now' ? c.dangerSoft : step.urgency === 'soon' ? c.warningSoft : c.primarySoft;

  async function schedule() {
    try {
      await setFollowUp(item.id, step!.followUpOn);
      onChange();
    } catch (e) {
      Alert.alert('Not saved', e instanceof Error ? e.message : '');
    }
  }

  return (
    <Card style={{ borderColor: tone, borderWidth: 1.5 }}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: soft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="flash-outline" size={20} color={tone} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: tone, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.8 }}>SUGGESTED NEXT STEP</Text>
          <Text style={{ color: c.text, fontSize: 16.5, fontWeight: '800', marginTop: 2 }}>{step.title}</Text>
          <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19, marginTop: 4 }}>{step.reason}</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: space.md }}>
        {step.letter ? (
          <Button title="Draft letter" icon="mail-outline" size="sm" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/case/letter', params: { caseId: item.id, kind: step.letter! } })} />
        ) : null}
        <Button title={`Remind ${formatDate(step.followUpOn)}`} icon="alarm-outline" variant="secondary" size="sm" style={{ flex: 1 }} onPress={schedule} />
      </View>
      <Text style={{ color: c.faint, fontSize: 11.5, marginTop: 8 }}>A practical default rhythm, not a legal rule. You decide.</Text>
    </Card>
  );
}
