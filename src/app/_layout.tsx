import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Loading } from '../components/ui';
import { AuthProvider, useAuth } from '../lib/auth';
import { isSupabaseConfigured } from '../lib/supabase';
import { ThemeProvider, useTheme } from '../theme';

function RootNavigator() {
  const { session, profile, loading } = useAuth();
  const { c } = useTheme();

  if (loading) return <Loading />;

  const signedIn = !!session;
  const hasOrg = !!profile?.organization_id;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: c.bg },
        headerShadowVisible: false,
        headerTintColor: c.text,
        headerTitleStyle: { fontWeight: '800', color: c.text },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: c.bg },
      }}
    >
      <Stack.Protected guard={signedIn && hasOrg}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="case/new" options={{ title: 'New claim case', presentation: 'modal' }} />
        <Stack.Screen name="case/[id]" options={{ title: 'Case' }} />
        <Stack.Screen name="case/edit/[id]" options={{ title: 'Edit case', presentation: 'modal' }} />
        <Stack.Screen name="case/letter" options={{ title: 'Letter' }} />
        <Stack.Screen name="case/intake" options={{ title: 'Create from email', presentation: 'modal' }} />
        <Stack.Screen name="carriers" options={{ title: 'Carrier scorecard' }} />
        <Stack.Screen name="ledger" options={{ title: 'Recovery ledger' }} />
        <Stack.Screen name="team" options={{ title: 'Team' }} />
      </Stack.Protected>

      <Stack.Protected guard={signedIn && !hasOrg}>
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

function MissingConfig() {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: c.bg }}>
      <Text style={{ fontSize: 22, fontWeight: '800', color: c.text, marginBottom: 12 }}>Supabase not configured</Text>
      <Text style={{ fontSize: 15, color: c.muted, lineHeight: 22 }}>
        Fill EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in the .env file, then restart with: npx expo start -c
      </Text>
    </View>
  );
}

function ThemedApp() {
  const { c, isDark } = useTheme();
  const navTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: { ...base.colors, primary: c.primary, background: c.bg, card: c.bg, text: c.text, border: c.border },
    };
  }, [c, isDark]);

  return (
    <NavThemeProvider value={navTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {isSupabaseConfigured ? (
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      ) : (
        <MissingConfig />
      )}
    </NavThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ThemedApp />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
