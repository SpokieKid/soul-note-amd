/**
 * [INPUT]: None (standalone utility)
 * [OUTPUT]: Exports useCachedFetch hook, cache invalidation utilities
 * [POS]: Client-side stale-while-revalidate cache — pages render instantly from memory, then silently refresh
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

/* ------------------------------------------------------------------ */
/*  In-memory cache store — survives across page navigations in SPA   */
/* ------------------------------------------------------------------ */

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const store = new Map<string, CacheEntry<unknown>>();

/** Default staleness window: 30 seconds */
const DEFAULT_STALE_MS = 30_000;

export function getCached<T>(key: string): T | undefined {
  return (store.get(key) as CacheEntry<T> | undefined)?.data;
}

export function setCached<T>(key: string, data: T): void {
  store.set(key, { data, timestamp: Date.now() });
}

function isFresh(key: string, staleMs: number): boolean {
  const entry = store.get(key);
  if (!entry) return false;
  return Date.now() - entry.timestamp < staleMs;
}

/** Invalidate one key or all keys matching a prefix */
export function invalidateCache(keyOrPrefix: string): void {
  if (store.has(keyOrPrefix)) {
    store.delete(keyOrPrefix);
    return;
  }
  for (const k of store.keys()) {
    if (k.startsWith(keyOrPrefix)) store.delete(k);
  }
}

/* ------------------------------------------------------------------ */
/*  React hook: stale-while-revalidate                                */
/* ------------------------------------------------------------------ */

import { useState, useEffect, useCallback, useRef } from "react";

interface UseCachedFetchOptions {
  /** Milliseconds before cached data is considered stale (default 30s) */
  staleMs?: number;
  /** Skip the fetch entirely (useful for conditional loading) */
  skip?: boolean;
}

interface UseCachedFetchResult<T> {
  data: T | undefined;
  loading: boolean;
  /** True only on the very first load when no cache exists */
  initialLoading: boolean;
  error: boolean;
  refetch: () => Promise<void>;
}

/**
 * Stale-while-revalidate hook for API endpoints.
 *
 * On mount:
 * 1. If cache hit → return cached data immediately (loading=false)
 * 2. If cache is stale → revalidate in background, update data silently
 * 3. If cache miss → show loading spinner, fetch fresh data
 *
 * @param key   Cache key — typically the API URL (e.g. "/api/diary?limit=3")
 * @param fetcher  Async function that returns the parsed data
 */
export function useCachedFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: UseCachedFetchOptions = {},
): UseCachedFetchResult<T> {
  const { staleMs = DEFAULT_STALE_MS, skip = false } = options;

  const cached = getCached<T>(key);
  const [data, setData] = useState<T | undefined>(cached);
  const [initialLoading, setInitialLoading] = useState(!cached && !skip);
  const [error, setError] = useState(false);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const doFetch = useCallback(async () => {
    try {
      const fresh = await fetcherRef.current();
      setCached(key, fresh);
      setData(fresh);
      setError(false);
    } catch {
      if (!getCached(key)) setError(true);
    } finally {
      setInitialLoading(false);
    }
  }, [key]);

  useEffect(() => {
    if (skip) return;

    if (cached && isFresh(key, staleMs)) {
      /* Cache is fresh — do nothing */
      setInitialLoading(false);
      return;
    }

    if (cached) {
      /* Cache exists but stale — background revalidate */
      setInitialLoading(false);
      doFetch();
      return;
    }

    /* No cache — hard load */
    doFetch();
  }, [key, skip, cached, staleMs, doFetch]);

  return {
    data,
    loading: initialLoading,
    initialLoading,
    error,
    refetch: doFetch,
  };
}
