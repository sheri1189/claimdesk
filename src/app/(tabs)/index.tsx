import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';
import { AreaChart, BarChart, DonutChart, HBarChart, Legend, RingGauge } from '../../components/charts';
import { Avatar, Button, Card, DeadlinePill, EmptyState, ErrorBox, IconTile, Screen, SectionHeader } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { MODE_ICON, MODE_LABEL, modeColor, money } from '../../lib/meta';
import { CLOSED_STATUSES } from '../../lib/meta';
import { syncReminders } from '../../lib/reminders';
import { buildStats } from '../../lib/stats';
import { useCases } from '../../lib/useCases';
import { daysBetween, formatDate, todayISO } from '../../rules';
import { font, radius, space, useTheme } from '../../theme';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function Overview() {
  const { c } = useTheme();
  const router = useRouter();
  const { organization, profile } = useAuth();
  const { cases, loading, refreshing, error, reload } = useCases();
  const today = todayISO();
  const cur = organization?.base_currency ?? 'GBP';
  const s = useMemo(() => buildStats(cases, today, c), [cases, today, c]);
  const first = profile?.full_name?.split(' ')[0] || 'there';
  const followUps = useMemo(
    () => cases.filter((x) => !CLOSED_STATUSES.has(x.status) && x.next_follow_up && x.next_follow_up <= today).sort((a, b) => a.next_follow_up!.localeCompare(b.next_follow_up!)),
    [cases, today],
  );

  // Keep local deadline reminders in step with the latest cases
  useEffect(() => {
    if (!loading) syncReminders(cases);
  }, [cases, loading]);

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={c.primary} />}>
      {/* Top bar */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: space.lg, gap: 12 }}>
        <Avatar name={profile?.full_name || organization?.name || 'C'} size={44} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.muted, fontSize: 13, fontWeight: '600' }}>{greeting()},</Text>
          <Text style={{ color: c.text, fontSize: font.lg, fontWeight: '800' }} numberOfLines={1}>
            {first}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill }}>
          <Ionicons name="business-outline" size={14} color={c.primary} />
          <Text style={{ color: c.text, fontSize: 12, fontWeight: '700', maxWidth: 120 }} numberOfLines={1}>
            {organization?.name}
          </Text>
        </View>
      </View>

      <ErrorBox message={error} />

      {/* Hero */}
      <LinearGradient colors={[c.heroFrom, c.heroTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: radius.xl, padding: space.xl, marginBottom: space.md, overflow: 'hidden' }}>
        <View style={{ position: 'absolute', right: -30, top: -30, width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.07)' }} />
        <Text style={{ color: '#C7D4FF', fontSize: 12, fontWeight: '800', letterSpacing: 1.2 }}>OPEN CLAIM EXPOSURE</Text>
        <Text style={{ color: '#fff', fontSize: 36, fontWeight: '800', letterSpacing: -1, marginTop: 6 }}>{money(s.exposure, cur)}</Text>
        <Text style={{ color: '#DCE4FF', fontSize: 13 }}>
          across {s.active} active case{s.active === 1 ? '' : 's'}
        </Text>
        <View style={{ flexDirection: 'row', marginTop: space.lg, gap: 10 }}>
          <HeroStat icon="checkmark-done-outline" label="Recovered" value={money(s.recovered, cur, true)} />
          <HeroStat icon="alarm-outline" label="Due ≤ 7 days" value={String(s.dueSoon)} warn={s.dueSoon > 0} />
          <HeroStat icon="folder-outline" label="Total cases" value={String(s.total)} />
        </View>
      </LinearGradient>

      {/* Quick links */}
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: space.md }}>
        {[
          { icon: 'add-circle-outline' as const, label: 'New case', go: () => router.push('/case/new') },
          { icon: 'sparkles-outline' as const, label: 'From email', go: () => router.push('/case/intake') },
          { icon: 'wallet-outline' as const, label: 'Ledger', go: () => router.push('/ledger') },
          { icon: 'people-outline' as const, label: 'Team', go: () => router.push('/team') },
        ].map((q) => (
          <Pressable key={q.label} onPress={q.go} style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 14, borderRadius: radius.lg, backgroundColor: c.card, borderWidth: 1, borderColor: c.border }}>
            <Ionicons name={q.icon} size={22} color={c.primary} />
            <Text style={{ color: c.text, fontWeight: '700', fontSize: 12.5 }}>{q.label}</Text>
          </Pressable>
        ))}
      </View>

      {followUps.length ? (
        <>
          <SectionHeader title={`Follow-ups due (${followUps.length})`} />
          <Card style={{ paddingVertical: space.sm }}>
            {followUps.slice(0, 5).map((x, i) => {
              const d = daysBetween(today, x.next_follow_up!);
              return (
                <Pressable key={x.id} onPress={() => router.push({ pathname: '/case/[id]', params: { id: x.id } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
                  <IconTile icon="alarm-outline" color={c.warning} soft={c.warningSoft} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: c.text, fontWeight: '700' }} numberOfLines={1}>{x.title}</Text>
                    <Text style={{ color: c.muted, fontSize: 12 }}>{x.reference} · {x.carrier_name || 'carrier'}</Text>
                  </View>
                  <Text style={{ color: d < 0 ? c.danger : c.warning, fontWeight: '800', fontSize: 12.5 }}>{d < 0 ? `${-d}d late` : 'Today'}</Text>
                </Pressable>
              );
            })}
          </Card>
        </>
      ) : null}

      {!loading && cases.length === 0 ? (
        <Card>
          <EmptyState
            icon="analytics-outline"
            title="Your dashboard is empty"
            text="Create your first claim case to see deadlines, exposure and recovery charts here."
            action={<Button title="Create first case" icon="add" onPress={() => router.push('/case/new')} />}
          />
        </Card>
      ) : null}

      {cases.length > 0 ? (
        <>
          {/* Recovery rate + KPIs */}
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <Card style={{ flex: 1, alignItems: 'center', paddingVertical: space.lg }}>
              <RingGauge value={s.recoveryRate} color={c.success} label="RECOVERED" />
              <Text style={{ color: c.muted, fontSize: 12, marginTop: 8, fontWeight: '600' }}>Recovery rate</Text>
            </Card>
            <View style={{ flex: 1.2, gap: space.md }}>
              <MiniKpi icon="cash-outline" color={c.primary} soft={c.primarySoft} label="Total claimed" value={money(s.claimed, cur, true)} />
              <MiniKpi icon="trending-up" color={c.success} soft={c.successSoft} label="Recovered" value={money(s.recovered, cur, true)} />
            </View>
          </View>

          {/* Urgent */}
          <SectionHeader title="Needs attention" action="All cases" onAction={() => router.push('/cases')} />
          {s.urgent.length === 0 ? (
            <Card>
              <Text style={{ color: c.muted }}>No upcoming deadlines. 🎉</Text>
            </Card>
          ) : (
            s.urgent.map(({ x, d }) => (
              <Card key={x.id} onPress={() => router.push({ pathname: '/case/[id]', params: { id: x.id } })} style={{ paddingVertical: space.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: c.cardAlt, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center' }}>
                    <MaterialCommunityIcons name={MODE_ICON[x.convention] as 'airplane'} size={21} color={modeColor(x.convention, c)} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: c.text, fontWeight: '700', fontSize: 14.5 }} numberOfLines={1}>
                      {x.title}
                    </Text>
                    <Text style={{ color: c.muted, fontSize: 12, marginTop: 2 }}>
                      {d.label} · {d.date ? formatDate(d.date) : '—'}
                    </Text>
                  </View>
                  <DeadlinePill days={d.date ? daysBetween(today, d.date) : null} />
                </View>
              </Card>
            ))
          )}

          {/* Deadline buckets */}
          <SectionHeader title="Deadline pipeline" />
          <Card>
            <Text style={{ color: c.muted, fontSize: 12.5, marginBottom: space.md }}>Active cases by time left to the next deadline</Text>
            <BarChart data={s.deadlineBuckets} />
          </Card>

          {/* Status donut */}
          <SectionHeader title="Cases by status" />
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
              <DonutChart data={s.byStatus} size={140} thickness={18} centerValue={String(s.total)} centerLabel="cases" />
              <Legend data={s.byStatus} />
            </View>
          </Card>

          {/* Mode pie */}
          <SectionHeader title="Transport mode mix" />
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
              <DonutChart data={s.byMode} size={140} thickness={34} />
              <Legend data={s.byMode} />
            </View>
            {s.claimedByMode.length > 0 ? (
              <View style={{ marginTop: space.lg }}>
                <Text style={{ color: c.muted, fontSize: 12.5, marginBottom: space.md, fontWeight: '600' }}>Amount claimed by mode</Text>
                <HBarChart data={s.claimedByMode} format={(v) => money(v, cur, true)} />
              </View>
            ) : null}
          </Card>

          {/* Trend */}
          <SectionHeader title="Claimed vs recovered" />
          <Card>
            <Text style={{ color: c.muted, fontSize: 12.5, marginBottom: space.md }}>Last 6 months, by case creation month</Text>
            <AreaChart
              labels={s.months}
              series={[
                { name: 'Claimed', color: c.primary, values: s.claimedSeries },
                { name: 'Recovered', color: c.success, values: s.recoveredSeries },
              ]}
              format={(v) => money(v, cur, true)}
            />
          </Card>

          {/* Modes quick legend */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: space.sm }}>
            {(['montreal', 'cmr', 'hague_visby', 'bifa'] as const).map((m) => (
              <View key={m} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: c.card, borderWidth: 1, borderColor: c.border }}>
                <MaterialCommunityIcons name={MODE_ICON[m] as 'airplane'} size={14} color={modeColor(m, c)} />
                <Text style={{ color: c.textSoft, fontSize: 12, fontWeight: '600' }}>{MODE_LABEL[m]}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

function HeroStat({ icon, label, value, warn }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; value: string; warn?: boolean }) {
  return (
    <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 14, padding: 10 }}>
      <Ionicons name={icon} size={16} color={warn ? '#FFD27A' : '#C7D4FF'} />
      <Text style={{ color: warn ? '#FFD27A' : '#fff', fontSize: 17, fontWeight: '800', marginTop: 6 }} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={{ color: '#C7D4FF', fontSize: 10.5, fontWeight: '600' }} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function MiniKpi({ icon, color, soft, label, value }: { icon: React.ComponentProps<typeof Ionicons>['name']; color: string; soft: string; label: string; value: string }) {
  const { c } = useTheme();
  return (
    <Card style={{ flex: 1, marginBottom: 0, flexDirection: 'row', alignItems: 'center', gap: 10, padding: space.md }}>
      <IconTile icon={icon} color={color} soft={soft} size={38} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontSize: 17, fontWeight: '800' }} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
        <Text style={{ color: c.muted, fontSize: 11.5, fontWeight: '600' }}>{label}</Text>
      </View>
    </Card>
  );
}
