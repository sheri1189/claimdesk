import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { Card, EmptyState, Loading, ProgressBar, Screen, SectionHeader } from '../components/ui';
import { useAuth } from '../lib/auth';
import { money } from '../lib/meta';
import { carrierScores } from '../lib/scorecard';
import { useCases } from '../lib/useCases';
import { space, useTheme } from '../theme';

export default function Carriers() {
  const { c } = useTheme();
  const { organization } = useAuth();
  const cur = organization?.base_currency ?? 'GBP';
  const { cases, loading } = useCases();
  if (loading) return <Loading />;
  const rows = carrierScores(cases, cur);

  return (
    <Screen edges={['bottom']}>
      <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19, marginBottom: space.md }}>
        Based only on your own cases, grouped by carrier name. Amounts count cases in {cur}. Small numbers are not a verdict on a carrier.
      </Text>
      <SectionHeader title="Carrier scorecard" />
      {rows.length === 0 ? (
        <Card><EmptyState icon="stats-chart-outline" title="No carriers yet" text="Add the carrier name on your cases and they will be compared here." /></Card>
      ) : (
        rows.map((r) => {
          const col = r.recoveryRate >= 0.7 ? c.success : r.recoveryRate >= 0.4 ? c.warning : c.danger;
          return (
            <Card key={r.carrier}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Ionicons name="business-outline" size={20} color={c.primary} />
                <Text style={{ color: c.text, fontWeight: '800', fontSize: 16, flex: 1 }} numberOfLines={1}>{r.carrier}</Text>
                <Text style={{ color: c.muted, fontSize: 12.5 }}>{r.cases} case{r.cases === 1 ? '' : 's'}</Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.md }}>
                <Stat label="Claimed" value={money(r.claimed, cur, true)} />
                <Stat label="Recovered" value={money(r.recovered, cur, true)} color={c.success} />
                <Stat label="Rejected" value={String(r.rejected)} color={r.rejected ? c.danger : undefined} />
                <Stat label="Avg days" value={r.avgDaysToRecover == null ? '—' : String(r.avgDaysToRecover)} />
              </View>
              <View style={{ marginTop: space.md }}>
                <ProgressBar value={r.recoveryRate} color={col} />
                <Text style={{ color: col, fontWeight: '800', fontSize: 12, marginTop: 4 }}>{Math.round(r.recoveryRate * 100)}% recovered · {r.open} open</Text>
              </View>
            </Card>
          );
        })
      )}
    </Screen>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  const { c } = useTheme();
  return (
    <View>
      <Text style={{ color: c.muted, fontSize: 11.5 }}>{label}</Text>
      <Text style={{ color: color ?? c.text, fontWeight: '800', fontSize: 15 }}>{value}</Text>
    </View>
  );
}
