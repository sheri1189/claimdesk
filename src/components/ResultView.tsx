import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Text, View } from 'react-native';
import { money } from '../lib/meta';
import { daysBetween, formatDate, todayISO, type ClaimResult } from '../rules';
import { font, radius, space, useTheme } from '../theme';
import { Card, DeadlinePill, Notice } from './ui';

export function ResultView({ result, currency }: { result: ClaimResult; currency?: string }) {
  const { c } = useTheme();
  const today = todayISO();
  const cur = result.limit.currency ?? currency ?? 'GBP';

  return (
    <View>
      {result.errors.length > 0 ? (
        <Card style={{ borderColor: c.danger, backgroundColor: c.dangerSoft }}>
          {result.errors.map((e) => (
            <Text key={e} style={{ color: c.danger, fontSize: font.sm }}>• {e}</Text>
          ))}
        </Card>
      ) : null}

      {/* Liability limit hero */}
      <LinearGradient
        colors={[c.heroFrom, c.heroTo]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: radius.lg, padding: space.lg, marginBottom: space.md }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Ionicons name="scale-outline" size={16} color="#C7D4FF" />
          <Text style={{ color: '#C7D4FF', fontSize: 11, fontWeight: '800', letterSpacing: 1.2 }}>CARRIER LIABILITY LIMIT</Text>
        </View>
        <Text style={{ color: '#fff', fontSize: 32, fontWeight: '800', marginTop: 8, letterSpacing: -0.8 }}>
          {result.limit.amount !== null
            ? money(result.limit.amount, cur)
            : result.limit.sdr !== null
              ? `${result.limit.sdr.toLocaleString('en-GB')} SDR`
              : '—'}
        </Text>
        {result.limit.amount !== null && result.limit.sdr !== null ? (
          <Text style={{ color: '#DCE4FF', fontSize: font.sm, fontWeight: '600' }}>{result.limit.sdr.toLocaleString('en-GB')} SDR</Text>
        ) : (
          <Text style={{ color: '#DCE4FF', fontSize: font.sm }}>Enter the weight to calculate</Text>
        )}
        <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.15)', marginVertical: 12 }} />
        <Text style={{ color: '#DCE4FF', fontSize: 12.5, lineHeight: 18 }}>{result.limit.basis}</Text>
        <Text style={{ color: '#9FB0E8', fontSize: 11, marginTop: 6, fontStyle: 'italic' }}>{result.limit.source}</Text>
      </LinearGradient>

      {/* Deadlines */}
      {result.deadlines.map((d) => {
        const days = d.date ? daysBetween(today, d.date) : null;
        const isNotice = d.kind === 'notice';
        return (
          <Card key={d.label}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: isNotice ? c.violetSoft : c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={isNotice ? 'mail-outline' : 'hourglass-outline'} size={21} color={isNotice ? c.violet : c.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 10.5, fontWeight: '800', color: c.muted, letterSpacing: 1 }}>{isNotice ? 'NOTICE DEADLINE' : 'TIME BAR'}</Text>
                <Text style={{ fontSize: font.md, fontWeight: '700', color: c.text, marginTop: 1 }}>{d.label}</Text>
              </View>
              <DeadlinePill days={days} />
            </View>
            <Text style={{ fontSize: font.xl, fontWeight: '800', color: c.text, marginTop: 12, letterSpacing: -0.4 }}>
              {d.date ? formatDate(d.date) : 'Add dates above'}
            </Text>
            <Text style={{ fontSize: 13, color: c.muted, marginTop: 6, lineHeight: 19 }}>{d.rule}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 }}>
              <Ionicons name="book-outline" size={12} color={c.faint} />
              <Text style={{ fontSize: 11, color: c.faint, fontStyle: 'italic', flex: 1 }}>{d.source}</Text>
            </View>
          </Card>
        );
      })}

      {result.warnings.map((w) => (
        <Notice key={w}>{w}</Notice>
      ))}
      <Notice tone="info">
        Decision support, not legal advice. Contract terms, national law and the transport document can change these dates and limits.
      </Notice>
    </View>
  );
}
