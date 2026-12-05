import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, Chip, DeadlinePill, EmptyState, ErrorBox, Header, IconButton, ProgressBar } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { CLOSED_STATUSES, MODE_ICON, MODE_LABEL, modeColor, money, statusMeta } from '../../lib/meta';
import { timeUsed, urgentDate } from '../../lib/stats';
import { useCases } from '../../lib/useCases';
import { daysBetween, formatDate, todayISO, type Convention } from '../../rules';
import { radius, shadow, space, useTheme } from '../../theme';

type Filter = 'active' | 'urgent' | 'closed' | 'all';

export default function CasesScreen() {
  const { c, isDark } = useTheme();
  const router = useRouter();
  const { organization } = useAuth();
  const { cases, loading, refreshing, error, reload } = useCases();
  const [filter, setFilter] = useState<Filter>('active');
  const [mode, setMode] = useState<Convention | 'all'>('all');
  const [q, setQ] = useState('');
  const today = todayISO();
  const cur = organization?.base_currency ?? 'GBP';

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return cases
      .filter((x) => {
        const closed = CLOSED_STATUSES.has(x.status);
        if (filter === 'active' && closed) return false;
        if (filter === 'closed' && !closed) return false;
        if (filter === 'urgent') {
          const d = urgentDate(x, today).date;
          if (closed || !d || daysBetween(today, d) > 14) return false;
        }
        if (mode !== 'all' && x.convention !== mode) return false;
        if (!needle) return true;
        return [x.reference, x.title, x.customer_name, x.carrier_name, x.transport_doc].some((v) => v?.toLowerCase().includes(needle));
      })
      .sort((a, b) => (urgentDate(a, today).date ?? '9999').localeCompare(urgentDate(b, today).date ?? '9999'));
  }, [cases, filter, mode, q, today]);

  const counts = useMemo(
    () => ({
      active: cases.filter((x) => !CLOSED_STATUSES.has(x.status)).length,
      urgent: cases.filter((x) => {
        const d = urgentDate(x, today).date;
        return !CLOSED_STATUSES.has(x.status) && d && daysBetween(today, d) <= 14;
      }).length,
      closed: cases.filter((x) => CLOSED_STATUSES.has(x.status)).length,
      all: cases.length,
    }),
    [cases, today],
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top']}>
      <FlatList
        data={visible}
        keyExtractor={(x) => x.id}
        contentContainerStyle={{ padding: space.lg, paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={c.primary} />}
        ListHeaderComponent={
          <View>
            <Header eyebrow={organization?.name} title="Claim cases" subtitle={`${counts.active} active · ${counts.urgent} due within 14 days`} right={<IconButton icon="add" tone="primary" size={46} onPress={() => router.push('/case/new')} />} />

            {/* Search */}
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.card, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, paddingHorizontal: 14, height: 50, marginBottom: space.md, ...shadow(c, isDark) }}>
              <Ionicons name="search-outline" size={19} color={c.faint} />
              <TextInput value={q} onChangeText={setQ} placeholder="Search ref, title, customer, carrier, AWB…" placeholderTextColor={c.faint} style={{ flex: 1, marginLeft: 10, color: c.text, fontSize: 15 }} returnKeyType="search" />
              {q ? (
                <Pressable onPress={() => setQ('')} hitSlop={10}>
                  <Ionicons name="close-circle" size={19} color={c.faint} />
                </Pressable>
              ) : null}
            </View>

            {/* Filters */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <Chip label={`Active ${counts.active}`} active={filter === 'active'} onPress={() => setFilter('active')} icon="pulse-outline" />
              <Chip label={`Urgent ${counts.urgent}`} active={filter === 'urgent'} onPress={() => setFilter('urgent')} icon="alarm-outline" />
              <Chip label={`Closed ${counts.closed}`} active={filter === 'closed'} onPress={() => setFilter('closed')} icon="archive-outline" />
              <Chip label={`All ${counts.all}`} active={filter === 'all'} onPress={() => setFilter('all')} icon="albums-outline" />
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: space.lg }}>
              {(['all', 'montreal', 'cmr', 'hague_visby', 'bifa'] as const).map((m) => {
                const active = mode === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => setMode(m)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.pill, borderWidth: 1, borderColor: active ? c.text : c.border, backgroundColor: active ? c.text : c.card }}
                  >
                    {m !== 'all' ? <MaterialCommunityIcons name={MODE_ICON[m] as 'airplane'} size={13} color={active ? c.bg : modeColor(m, c)} /> : null}
                    <Text style={{ fontSize: 12, fontWeight: '700', color: active ? c.bg : c.textSoft }}>{m === 'all' ? 'All modes' : MODE_LABEL[m]}</Text>
                  </Pressable>
                );
              })}
            </View>
            <ErrorBox message={error} />
          </View>
        }
        ListEmptyComponent={
          !loading ? (
            <EmptyState
              icon={q ? 'search-outline' : 'folder-open-outline'}
              title={q ? 'No matching cases' : 'No cases here'}
              text={q ? 'Try a different reference, customer or carrier.' : 'Log a damaged, lost or delayed shipment and ClaimDesk will track every deadline for you.'}
            />
          ) : undefined
        }
        renderItem={({ item }) => {
          const u = urgentDate(item, today);
          const days = u.date ? daysBetween(today, u.date) : null;
          const closed = CLOSED_STATUSES.has(item.status);
          const sm = statusMeta(item.status, c);
          const mc = modeColor(item.convention, c);
          const used = timeUsed(item, today);
          return (
            <Pressable
              onPress={() => router.push({ pathname: '/case/[id]', params: { id: item.id } })}
              style={({ pressed }) => [
                { backgroundColor: c.card, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, marginBottom: space.md, overflow: 'hidden', ...shadow(c, isDark) },
                pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
              ]}
            >
              <View style={{ flexDirection: 'row' }}>
                <View style={{ width: 4, backgroundColor: mc }} />
                <View style={{ flex: 1, padding: space.lg }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: c.cardAlt, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center' }}>
                      <MaterialCommunityIcons name={MODE_ICON[item.convention] as 'airplane'} size={20} color={mc} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 11.5, color: c.muted, fontWeight: '700', letterSpacing: 0.4 }}>
                        {item.reference} · {MODE_LABEL[item.convention].toUpperCase()} · {item.claim_type.toUpperCase()}
                      </Text>
                      <Text style={{ fontSize: 15.5, color: c.text, fontWeight: '700', marginTop: 2 }} numberOfLines={1}>
                        {item.title}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={c.faint} />
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                    <Badge text={sm.label} color={sm.color} soft={sm.soft} icon={sm.icon as 'radio-button-on'} />
                    <DeadlinePill days={days} closed={closed} />
                    {!closed && item.next_follow_up ? (
                      <Badge
                        text={item.next_follow_up <= today ? 'Follow-up due' : `Follow-up ${formatDate(item.next_follow_up)}`}
                        color={item.next_follow_up <= today ? c.warning : c.muted}
                        soft={item.next_follow_up <= today ? c.warningSoft : c.cardAlt}
                        icon="alarm-outline"
                      />
                    ) : null}
                    {item.claimed_amount ? <Text style={{ marginLeft: 'auto', color: c.text, fontWeight: '800' }}>{money(item.claimed_amount, item.currency || cur)}</Text> : null}
                  </View>

                  {!closed && item.time_bar_date ? (
                    <View style={{ marginTop: 12 }}>
                      <ProgressBar value={used} color={used > 0.85 ? c.danger : used > 0.6 ? c.warning : c.primary} height={5} />
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                        <Text style={{ fontSize: 11.5, color: c.muted }}>
                          {u.label}: <Text style={{ color: c.textSoft, fontWeight: '700' }}>{u.date ? formatDate(u.date) : '—'}</Text>
                        </Text>
                        <Text style={{ fontSize: 11.5, color: c.faint }}>{Math.round(used * 100)}% of window used</Text>
                      </View>
                    </View>
                  ) : null}
                  {item.customer_name || item.carrier_name ? (
                    <Text style={{ fontSize: 12, color: c.muted, marginTop: 8 }} numberOfLines={1}>
                      {[item.customer_name, item.carrier_name].filter(Boolean).join('  →  ')}
                    </Text>
                  ) : null}
                </View>
              </View>
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}
