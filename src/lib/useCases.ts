import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useAuth } from './auth';
import { listCases } from './cases';
import type { ClaimCase } from './types';

/** Loads the workspace's cases every time the screen comes into focus. */
export function useCases() {
  const { organization } = useAuth();
  const [cases, setCases] = useState<ClaimCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (!organization) return;
      if (isRefresh) setRefreshing(true);
      setError(null);
      try {
        setCases(await listCases(organization.id));
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not load cases');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [organization],
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return { cases, loading, refreshing, error, reload: () => load(true) };
}
