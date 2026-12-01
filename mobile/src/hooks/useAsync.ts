import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client';

interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: ApiError | null;
  refreshing: boolean;
}

/**
 * Runs an async loader on mount and exposes reload/refresh.
 * Unmount-safe: a late response never sets state on a dead screen.
 */
export function useAsync<T>(
  loader: () => Promise<T>,
  deps: unknown[] = [],
  options: { immediate?: boolean } = {},
) {
  const { immediate = true } = options;
  const [state, setState] = useState<AsyncState<T>>({
    data: null,
    loading: immediate,
    error: null,
    refreshing: false,
  });

  const mounted = useRef(true);
  const loadedAt = useRef(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(async (mode: 'load' | 'refresh' | 'silent' = 'load') => {
    // Stamped at the start, so a revalidate during the first load is skipped.
    loadedAt.current = Date.now();
    // "silent" updates in the background: no spinner, current data stays on screen.
    if (mode !== 'silent') {
      setState((prev) => ({
        ...prev,
        loading: mode === 'load' ? true : prev.loading,
        refreshing: mode === 'refresh',
        error: null,
      }));
    }
    try {
      const data = await loaderRef.current();
      if (!mounted.current) return;
      setState({ data, loading: false, error: null, refreshing: false });
    } catch (err) {
      if (!mounted.current) return;
      loadedAt.current = 0; // failed: let the next visit try again
      setState((prev) => ({
        ...prev,
        loading: false,
        refreshing: false,
        error:
          err instanceof ApiError
            ? err
            : new ApiError('Something went wrong. Please try again.', 'UNKNOWN', 0),
      }));
    }
  }, []);

  useEffect(() => {
    if (immediate) void run('load');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return {
    ...state,
    reload: () => run('load'),
    /** Pull-to-refresh: shows the spinner. */
    refresh: () => run('refresh'),
    /**
     * For returning to a screen: quietly re-checks only if the data is older
     * than `maxAgeMs`, so going back and forth doesn't reload every time.
     */
    revalidate: (maxAgeMs = 30_000) =>
      Date.now() - loadedAt.current > maxAgeMs ? run('silent') : Promise.resolve(),
    setData: (data: T) => setState((prev) => ({ ...prev, data })),
  };
}
