import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';

export function AuthHero({ title, subtitle }: { title: string; subtitle: string }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient
      colors={[c.heroFrom, c.heroTo]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ paddingTop: insets.top + 28, paddingHorizontal: 24, paddingBottom: 56, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 }}
    >
      {/* decorative circles */}
      <View style={{ position: 'absolute', right: -40, top: -30, width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(255,255,255,0.07)' }} />
      <View style={{ position: 'absolute', right: 40, top: 90, width: 90, height: 90, borderRadius: 45, backgroundColor: 'rgba(255,255,255,0.06)' }} />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 28 }}>
        <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="shield-checkmark" size={22} color="#fff" />
        </View>
        <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800', letterSpacing: -0.3 }}>ClaimDesk</Text>
      </View>
      <Text style={{ color: '#fff', fontSize: 30, fontWeight: '800', letterSpacing: -0.8 }}>{title}</Text>
      <Text style={{ color: '#D6DEFF', fontSize: 15, marginTop: 8, lineHeight: 22 }}>{subtitle}</Text>

      <View style={{ flexDirection: 'row', gap: 16, marginTop: 20 }}>
        {[
          ['time-outline', 'Deadline alerts'],
          ['scale-outline', 'Liability limits'],
          ['camera-outline', 'Photo proof'],
        ].map(([icon, label]) => (
          <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Ionicons name={icon as 'time-outline'} size={14} color="#BFD0FF" />
            <Text style={{ color: '#BFD0FF', fontSize: 12, fontWeight: '600' }}>{label}</Text>
          </View>
        ))}
      </View>
    </LinearGradient>
  );
}
