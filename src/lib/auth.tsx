import type { Session } from '@supabase/supabase-js';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import type { Organization, Profile } from './types';

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  organization: Organization | null;
  loading: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

/** Never let a slow / unreachable network keep the app on the spinner forever. */
function withTimeout<T>(p: PromiseLike<T>, ms = 8000): Promise<T> {
  return Promise.race([
    Promise.resolve(p),
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('Request timed out')), ms)),
  ]);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) {
      setProfile(null);
      setOrganization(null);
      return;
    }
    try {
      const { data: p, error } = await withTimeout(
        supabase.from('profiles').select('id, email, full_name, organization_id').eq('id', s.user.id).maybeSingle(),
      );
      if (error) console.warn('[auth] profile load failed:', error.message);
      setProfile((p as Profile | null) ?? null);

      if (p?.organization_id) {
        const { data: o, error: orgErr } = await withTimeout(
          supabase.from('organizations').select('id, name, country, base_currency, sdr_rate').eq('id', p.organization_id).maybeSingle(),
        );
        if (orgErr) console.warn('[auth] organization load failed:', orgErr.message);
        setOrganization((o as Organization | null) ?? null);
      } else {
        setOrganization(null);
      }
    } catch (e) {
      console.warn('[auth] loadProfile error:', e instanceof Error ? e.message : e);
      setProfile(null);
      setOrganization(null);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    // Safety net: whatever happens, stop the spinner after 10 seconds.
    const failSafe = setTimeout(() => mounted && setLoading(false), 10_000);

    // onAuthStateChange fires INITIAL_SESSION straight away, so we don't
    // need a separate getSession() call.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      if (!mounted) return;
      setSession(s);
      // Don't await Supabase calls inside this callback (can deadlock) — defer.
      setTimeout(() => {
        loadProfile(s).finally(() => {
          if (mounted) setLoading(false);
        });
      }, 0);
    });

    return () => {
      mounted = false;
      clearTimeout(failSafe);
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    setSession(data.session);
    await loadProfile(data.session);
  }, [loadProfile]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const value = useMemo(
    () => ({ session, profile, organization, loading, refresh, signOut }),
    [session, profile, organization, loading, refresh, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
