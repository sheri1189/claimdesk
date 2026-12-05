import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { LETTER_KINDS } from '../../lib/letters';
import type { Letter } from '../../lib/workflow';
import { formatDate } from '../../rules';
import { radius, space, useTheme } from '../../theme';
import { Card } from '../ui';

export function Letters({ caseId, letters }: { caseId: string; letters: Letter[] }) {
  const { c } = useTheme();
  const router = useRouter();
  return (
    <Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {LETTER_KINDS.map((k) => (
          <Pressable
            key={k.kind}
            onPress={() => router.push({ pathname: '/case/letter', params: { caseId, kind: k.kind } })}
            style={{ width: '48.5%', padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.cardAlt, gap: 6 }}
          >
            <Ionicons name={k.icon as 'mail-outline'} size={20} color={c.primary} />
            <Text style={{ color: c.text, fontWeight: '800', fontSize: 13.5 }}>{k.title}</Text>
            <Text style={{ color: c.muted, fontSize: 11.5, lineHeight: 16 }}>{k.description}</Text>
          </Pressable>
        ))}
      </View>
      {letters.length ? (
        <View style={{ marginTop: space.md }}>
          <Text style={{ color: c.muted, fontSize: 12.5, fontWeight: '700', marginBottom: 4 }}>SAVED LETTERS</Text>
          {letters.map((l) => (
            <Pressable
              key={l.id}
              onPress={() => router.push({ pathname: '/case/letter', params: { caseId, letterId: l.id } })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: c.border }}
            >
              <Ionicons name="document-text-outline" size={18} color={c.muted} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontWeight: '700' }} numberOfLines={1}>{l.subject}</Text>
                <Text style={{ color: c.faint, fontSize: 12 }}>{formatDate(l.created_at.slice(0, 10))}{l.recipient ? ` · ${l.recipient}` : ''}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={c.faint} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </Card>
  );
}
