interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

interface GasCacheState {
  entries: Map<string, CacheEntry<unknown>>;
  inflight: Map<string, Promise<unknown>>;
  brokenReportUntil: number;
}

const GLOBAL_CACHE_KEY = "__kolam_mandala_gas_cache__";

function getState(): GasCacheState {
  const g = globalThis as unknown as Record<string, GasCacheState | undefined>;
  if (!g[GLOBAL_CACHE_KEY]) {
    g[GLOBAL_CACHE_KEY] = {
      entries: new Map(),
      inflight: new Map(),
      brokenReportUntil: 0,
    };
  }
  return g[GLOBAL_CACHE_KEY]!;
}

export function isGasCacheEnabled(): boolean {
  return process.env.USE_IN_MEMORY_STORE !== "true";
}

export function buildGasCacheKey(action: string, payload: Record<string, unknown> = {}): string {
  const keys = Object.keys(payload).sort();
  const normalized: Record<string, unknown> = {};
  for (const k of keys) {
    normalized[k] = payload[k];
  }
  return `${action}:${JSON.stringify(normalized)}`;
}

export function getGasCacheEntry<T>(key: string): T | undefined {
  if (!isGasCacheEnabled()) return undefined;
  const state = getState();
  const hit = state.entries.get(key);
  if (!hit) return undefined;
  if (Date.now() > hit.expiresAt) {
    state.entries.delete(key);
    return undefined;
  }
  return hit.value as T;
}

export function setGasCacheEntry(key: string, value: unknown, ttlMs: number): void {
  if (!isGasCacheEnabled() || ttlMs <= 0) return;
  const state = getState();
  state.entries.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}

export async function getOrFetchGasCached<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>
): Promise<T> {
  if (!isGasCacheEnabled()) {
    return fetcher();
  }

  const cached = getGasCacheEntry<T>(key);
  if (cached !== undefined) {
    return cached;
  }

  const state = getState();
  const pending = state.inflight.get(key) as Promise<T> | undefined;
  if (pending) {
    return pending;
  }

  const promise = fetcher()
    .then((result) => {
      if (result !== null && result !== undefined) {
        setGasCacheEntry(key, result, ttlMs);
      }
      return result;
    })
    .finally(() => {
      state.inflight.delete(key);
    });

  state.inflight.set(key, promise);
  return promise;
}

export function invalidateGasCachePrefixes(prefixes?: string[]): void {
  const state = getState();
  if (!prefixes || prefixes.length === 0) {
    state.entries.clear();
    return;
  }
  for (const key of state.entries.keys()) {
    if (prefixes.some((p) => key.startsWith(p))) {
      state.entries.delete(key);
    }
  }
}

export function isBrokenGasReportFlagged(): boolean {
  if (!isGasCacheEnabled()) return false;
  return Date.now() < getState().brokenReportUntil;
}

export function markBrokenGasReportFlagged(ttlMs = 300_000): void {
  if (!isGasCacheEnabled()) return;
  getState().brokenReportUntil = Date.now() + ttlMs;
}
