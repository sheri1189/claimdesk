import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';
import { BarChart } from '../components/charts';
import { Card, EmptyState, ErrorBox, Loading, Screen, SectionHeader } from '../components/ui';
import { useAuth } from '../lib/auth';
import { money } from '../lib/meta';
import { listOrgPayments, type LedgerRow } from '../lib/workflow';
import { formatDate } from '../rules';
import { space, useTheme } from '../theme';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function Ledger() {
  const { c } = useTheme();
  const router = useRouter();
  const { organization } = useAuth();
  const cur = organization?.base_currency ?? 'GBP';
  const [rows, setRows] = useState<LedgerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (r = false) => {
    if (!organization) return;
    if (r) setRefreshing(true);
    try {
      setError(null);
      setRows(await listOrgPayments(organization.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load. Did you run supabase/003_workflow.sql?');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [organization]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Totals only for payments in the workspace currency, so currencies are never mixed.
  const same = rows.filter((r) => r.currency === cur);
  const total = same.reduce((s, r) => s + Number(r.amount), 0);
  const other = rows.length - same.length;

  const monthly = useMemo(() => {
    const now = new Date();
    const keys: { key: string; label: string }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      keys.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: MONTHS[d.getMonth()] });
    }
    return keys.map((k) => ({ label: k.label, value: same.filter((r) => r.received_on.startsWith(k.key)).reduce((s, r) => s + Number(r.amount), 0) }));
  }, [same]);

  if (loading) return <Loading />;
  return (
    <Screen edges={['bottom']} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={c.primary} />}>
      <ErrorBox message={error} />
      <Card>
        <Text style={{ color: c.muted, fontSize: 12.5, fontWeight: '700' }}>TOTAL RECOVERED</Text>
        <Text style={{ color: c.success, fontSize: 32, fontWeight: '800', letterSpacing: -0.8, marginTop: 4 }}>{money(total, cur)}</Text>
        <Text style={{ color: c.muted, fontSize: 12.5 }}>{same.length} payment{same.length === 1 ? '' : 's'}{other ? ` · ${other} in other currencies not included` : ''}</Text>
      </Card>

      {rows.length ? (
        <>
          <SectionHeader title="Last 6 months" />
          <Card>
            <BarChart data={monthly.map((m) => ({ label: m.label, value: m.value, color: c.success }))} format={(v) => (v ? money(v, cur, true) : '0')} />
          </Card>
        </>
      ) : null}

      <SectionHeader title="Payments" />
      <Card style={{ paddingVertical: space.sm }}>
        {rows.length === 0 ? (
          <EmptyState icon="wallet-outline" title="No payments yet" text="Record payments from a case page when the carrier or insurer pays." />
        ) : (
          rows.map((r, i) => (
            <Pressable key={r.id} onPress={() => router.push({ pathname: '/case/[id]', params: { id: r.case_id } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
              <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: c.successSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="arrow-down" size={17} color={c.success} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontWeight: '700' }} numberOfLines={1}>{r.cases?.reference ?? 'Case'} · {r.payer || 'Payment'}</Text>
                <Text style={{ color: c.faint, fontSize: 12 }} numberOfLines={1}>{formatDate(r.received_on)}{r.cases?.title ? ` · ${r.cases.title}` : ''}</Text>
              </View>
              <Text style={{ color: c.success, fontWeight: '800' }}>+{money(r.amount, r.currency)}</Text>
            </Pressable>
          ))
        )}
      </Card>
    </Screen>
  );
}
