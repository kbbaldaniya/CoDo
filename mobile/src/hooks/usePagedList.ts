import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import type { PageMeta } from '../types/api';

type Loader<T> = (
  page: number,
) => Promise<{ items: T[]; meta?: (PageMeta & { unread?: number }) | undefined }>;

/**
 * Infinite list with pull-to-refresh. Pagination keeps long lists cheap for
 * both the device and the database (§17).
 */
export function usePagedList<T>(loader: Loader<T>, deps: unknown[] = []) {
  const [items, setItems] = useState<T[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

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

  const fetchPage = useCallback(
    async (page: number, mode: 'load' | 'refresh' | 'more' | 'silent') => {
      // Stamped at the start, so a revalidate during the first load is skipped.
      if (page === 1) loadedAt.current = Date.now();
      if (mode === 'load') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      if (mode === 'more') setLoadingMore(true);
      if (mode !== 'silent') setError(null);

      try {
        const result = await loaderRef.current(page);
        if (!mounted.current) return;
        setItems((prev) => (mode === 'more' ? [...prev, ...result.items] : result.items));
        setMeta(result.meta ?? null);
      } catch (err) {
        if (!mounted.current) return;
        if (page === 1) loadedAt.current = 0; // failed: let the next visit try again
        setError(
          err instanceof ApiError
            ? err
            : new ApiError('Something went wrong. Please try again.', 'UNKNOWN', 0),
        );
      } finally {
        if (!mounted.current) return;
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [],
  );

  useEffect(() => {
    void fetchPage(1, 'load');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const loadMore = useCallback(() => {
    if (loadingMore || loading || refreshing) return;
    if (!meta?.hasNext) return;
    void fetchPage(meta.page + 1, 'more');
  }, [fetchPage, loading, loadingMore, meta, refreshing]);

  return {
    items,
    meta,
    loading,
    refreshing,
    loadingMore,
    error,
    /** Pull-to-refresh: shows the spinner. */
    refresh: () => fetchPage(1, 'refresh'),
    /** For returning to a screen: quiet re-check, only if older than `maxAgeMs`. */
    revalidate: (maxAgeMs = 30_000) =>
      Date.now() - loadedAt.current > maxAgeMs ? fetchPage(1, 'silent') : Promise.resolve(),
    reload: () => fetchPage(1, 'load'),
    loadMore,
    /** Local edit without a round trip, e.g. after a status change. */
    patchItem: (predicate: (item: T) => boolean, updater: (item: T) => T) =>
      setItems((prev) => prev.map((item) => (predicate(item) ? updater(item) : item))),
    removeItem: (predicate: (item: T) => boolean) =>
      setItems((prev) => prev.filter((item) => !predicate(item))),
  };
}
