import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, Share, Text, View } from 'react-native';
import { Avatar, Badge, Button, Card, EmptyState, ErrorBox, Field, Loading, Notice, Screen, SectionHeader, Segmented } from '../components/ui';
import { useAuth } from '../lib/auth';
import { inviteMember, listInvites, listMembers, myRole, removeMember, revokeInvite, type Invite, type Member, type Role } from '../lib/workflow';
import { formatDate } from '../rules';
import { space, useTheme } from '../theme';

const ROLE_OPTIONS = [
  { value: 'member', label: 'Member', icon: 'person-outline' as const },
  { value: 'admin', label: 'Admin', icon: 'shield-checkmark-outline' as const },
];

export default function Team() {
  const { c } = useTheme();
  const { organization, session } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [role, setRole] = useState<Role | null>(null);
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'member' | 'admin'>('member');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isAdmin = role === 'owner' || role === 'admin';

  const load = useCallback(async () => {
    if (!organization) return;
    try {
      setError(null);
      const [m, r] = await Promise.all([listMembers(organization.id), myRole(organization.id)]);
      setMembers(m);
      setRole(r);
      setInvites(await listInvites(organization.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load. Did you run supabase/003_workflow.sql?');
    } finally {
      setLoading(false);
    }
  }, [organization]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  function shareInvite(to: string) {
    Share.share({
      message: `You're invited to join ${organization?.name} on ClaimDesk.\n\n1. Install the ClaimDesk app\n2. Sign up with this email: ${to}\n3. Tap "Join" on the welcome screen.`,
    });
  }

  async function invite() {
    if (!organization || !session) return;
    const e = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return setError('Enter a valid email address.');
    setBusy(true);
    setError(null);
    try {
      await inviteMember({ organizationId: organization.id, userId: session.user.id, email: e, role: inviteRole });
      setEmail('');
      await load();
      Alert.alert('Invite created', `Ask ${e} to sign up with that email — they will see a Join button.`, [
        { text: 'OK' },
        { text: 'Share message', onPress: () => shareInvite(e) },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not invite');
    } finally {
      setBusy(false);
    }
  }

  function revoke(i: Invite) {
    Alert.alert('Cancel invite?', i.email, [
      { text: 'Keep', style: 'cancel' },
      { text: 'Cancel invite', style: 'destructive', onPress: async () => { try { await revokeInvite(i.id); load(); } catch (e) { Alert.alert('Failed', e instanceof Error ? e.message : ''); } } },
    ]);
  }

  function remove(m: Member) {
    if (!organization) return;
    Alert.alert('Remove from workspace?', `${m.full_name || m.email} will lose access to all cases.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => { try { await removeMember(organization.id, m.user_id); load(); } catch (e) { Alert.alert('Failed', e instanceof Error ? e.message : ''); } } },
    ]);
  }

  if (loading) return <Loading />;
  const roleColor = (r: Role) => (r === 'owner' ? c.violet : r === 'admin' ? c.primary : c.muted);
  const roleSoft = (r: Role) => (r === 'owner' ? c.violetSoft : r === 'admin' ? c.primarySoft : c.cardAlt);

  return (
    <Screen edges={['bottom']}>
      <ErrorBox message={error} />

      {isAdmin ? (
        <>
          <SectionHeader title="Invite a teammate" />
          <Card>
            <Field label="Email" icon="mail-outline" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="colleague@company.com" />
            <Segmented label="Role" options={ROLE_OPTIONS} value={inviteRole} onChange={(v) => setInviteRole(v as 'member' | 'admin')} />
            <Button title="Send invite" icon="person-add-outline" onPress={invite} loading={busy} />
          </Card>
        </>
      ) : (
        <Notice tone="info">Only owners and admins can invite or remove teammates.</Notice>
      )}

      <SectionHeader title={`Members (${members.length})`} />
      <Card style={{ paddingVertical: space.sm }}>
        {members.map((m, i) => (
          <View key={m.user_id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
            <Avatar name={m.full_name || m.email || '?'} size={38} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontWeight: '700' }} numberOfLines={1}>{m.full_name || m.email}{m.user_id === session?.user.id ? ' (you)' : ''}</Text>
              <Text style={{ color: c.faint, fontSize: 12 }} numberOfLines={1}>{m.email}</Text>
            </View>
            <Badge text={m.role} color={roleColor(m.role)} soft={roleSoft(m.role)} />
            {isAdmin && m.role !== 'owner' && m.user_id !== session?.user.id ? (
              <Pressable hitSlop={8} onPress={() => remove(m)}><Ionicons name="close-circle-outline" size={22} color={c.danger} /></Pressable>
            ) : null}
          </View>
        ))}
      </Card>

      <SectionHeader title={`Pending invites (${invites.length})`} />
      <Card style={{ paddingVertical: space.sm }}>
        {invites.length === 0 ? (
          <EmptyState icon="mail-open-outline" title="No pending invites" text="Invited people appear here until they join." />
        ) : (
          invites.map((i, n) => (
            <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: n ? 1 : 0, borderTopColor: c.border }}>
              <Ionicons name="time-outline" size={20} color={c.warning} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontWeight: '700' }} numberOfLines={1}>{i.email}</Text>
                <Text style={{ color: c.faint, fontSize: 12 }}>{i.role} · invited {formatDate(i.created_at.slice(0, 10))}</Text>
              </View>
              <Pressable hitSlop={8} onPress={() => shareInvite(i.email)}><Ionicons name="share-social-outline" size={20} color={c.primary} /></Pressable>
              {isAdmin ? <Pressable hitSlop={8} onPress={() => revoke(i)}><Ionicons name="trash-outline" size={20} color={c.danger} /></Pressable> : null}
            </View>
          ))
        )}
      </Card>
    </Screen>
  );
}
