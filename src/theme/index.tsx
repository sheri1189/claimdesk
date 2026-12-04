import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SystemUI from 'expo-system-ui';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

export type ThemeMode = 'system' | 'light' | 'dark';

const light = {
  bg: '#F3F5FA',
  bgElevated: '#FFFFFF',
  card: '#FFFFFF',
  cardAlt: '#F7F9FC',
  text: '#0B1324',
  textSoft: '#334155',
  muted: '#64748B',
  faint: '#94A3B8',
  border: '#E3E8F0',
  borderStrong: '#CBD5E1',
  input: '#FFFFFF',
  primary: '#2F5BFF',
  primaryDark: '#1E40D6',
  primarySoft: '#E8EEFF',
  onPrimary: '#FFFFFF',
  accent: '#0EA5A4',
  accentSoft: '#DDF6F5',
  danger: '#E5484D',
  dangerSoft: '#FDECEC',
  warning: '#E08A00',
  warningSoft: '#FFF4DC',
  success: '#12A15F',
  successSoft: '#E2F6EC',
  violet: '#7C5CFF',
  violetSoft: '#EFEAFF',
  heroFrom: '#1B2A6B',
  heroTo: '#2F5BFF',
  shadow: '#0B1324',
  overlay: 'rgba(11,19,36,0.55)',
  chart: ['#2F5BFF', '#0EA5A4', '#7C5CFF', '#E08A00', '#E5484D', '#12A15F', '#94A3B8'],
};

const dark: typeof light = {
  bg: '#0A0F1C',
  bgElevated: '#111829',
  card: '#121A2C',
  cardAlt: '#0F1626',
  text: '#E8EEF9',
  textSoft: '#C3CEE2',
  muted: '#8B9AB8',
  faint: '#5D6B88',
  border: '#1F2A42',
  borderStrong: '#2C3A58',
  input: '#0F1626',
  primary: '#5B82FF',
  primaryDark: '#3F69F5',
  primarySoft: '#1A2650',
  onPrimary: '#FFFFFF',
  accent: '#2DD4BF',
  accentSoft: '#0E2E2E',
  danger: '#FF6B6E',
  dangerSoft: '#3A1619',
  warning: '#FFB020',
  warningSoft: '#3A2A0A',
  success: '#34D399',
  successSoft: '#0E2E22',
  violet: '#A28BFF',
  violetSoft: '#231C45',
  heroFrom: '#0E1636',
  heroTo: '#2A46C9',
  shadow: '#000000',
  overlay: 'rgba(0,0,0,0.7)',
  chart: ['#5B82FF', '#2DD4BF', '#A28BFF', '#FFB020', '#FF6B6E', '#34D399', '#5D6B88'],
};

export type Colors = typeof light;
export const palettes = { light, dark };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 8, md: 12, lg: 18, xl: 24, pill: 999 };
export const font = { xs: 12, sm: 14, md: 16, lg: 18, xl: 22, xxl: 30 };

interface ThemeState {
  c: Colors;
  isDark: boolean;
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeState | null>(null);
const STORAGE_KEY = 'claimdesk.themeMode';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((v) => {
        if (v === 'light' || v === 'dark' || v === 'system') setModeState(v);
      })
      .catch(() => {});
  }, []);

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m);
    AsyncStorage.setItem(STORAGE_KEY, m).catch(() => {});
  }, []);

  const isDark = mode === 'dark' || (mode === 'system' && system === 'dark');
  const c = isDark ? dark : light;

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.bg).catch(() => {});
  }, [c.bg]);

  const value = useMemo(() => ({ c, isDark, mode, setMode }), [c, isDark, mode, setMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeState {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}

/** Memoised StyleSheet factory that re-runs when the theme changes. */
export function useStyles<T>(factory: (c: Colors, isDark: boolean) => T): T {
  const { c, isDark } = useTheme();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => factory(c, isDark), [c, isDark]);
}

export function shadow(c: Colors, isDark: boolean, level: 1 | 2 = 1) {
  if (isDark) return {};
  return {
    shadowColor: c.shadow,
    shadowOpacity: level === 1 ? 0.06 : 0.12,
    shadowRadius: level === 1 ? 10 : 18,
    shadowOffset: { width: 0, height: level === 1 ? 4 : 8 },
    elevation: level === 1 ? 2 : 5,
  };
}
