import {
  buildGasCacheKey,
  getOrFetchGasCached,
  invalidateGasCachePrefixes,
  isGasCacheEnabled,
} from "./gas-cache";
import { dispatchInMemoryGas } from "./in-memory-store";

interface GasEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

const READ_TTL_MS: Record<string, number> = {
  "settings.get": 120_000,
  "setup.status": 60_000,
  "transactions.getByCode": 30_000,
  "transactions.list": 15_000,
  "payments.list": 15_000,
  "tickets.list": 15_000,
  "reports.dashboard": 15_000,
  "logs.list": 15_000,
  "admin.list": 30_000,
};

const INVALIDATION_PREFIXES: Record<string, string[]> = {
  "settings.update": ["settings.get"],
  "auth.bootstrapSuperAdmin": ["setup.status", "admin.list", "logs.list"],
  "admin.create": ["admin.list", "logs.list"],
  "admin.update": ["admin.list", "logs.list"],
  "transactions.create": [
    "transactions.list",
    "payments.list",
    "tickets.list",
    "reports.dashboard",
    "logs.list",
  ],
  "transactions.cancel": [
    "transactions.getByCode",
    "transactions.list",
    "payments.list",
    "tickets.list",
    "reports.dashboard",
    "logs.list",
  ],
  "transactions.sweepExpired": [
    "transactions.getByCode",
    "transactions.list",
    "payments.list",
    "tickets.list",
    "reports.dashboard",
    "logs.list",
  ],
  "payments.confirm": [
    "transactions.getByCode",
    "transactions.list",
    "payments.list",
    "tickets.list",
    "reports.dashboard",
    "logs.list",
  ],
  "payments.attachReference": ["transactions.getByCode", "payments.list"],
  "payments.webhook": [
    "transactions.getByCode",
    "transactions.list",
    "payments.list",
    "tickets.list",
    "reports.dashboard",
    "logs.list",
  ],
  "tickets.redeem": [
    "transactions.getByCode",
    "transactions.list",
    "tickets.list",
    "reports.dashboard",
    "logs.list",
  ],
};

async function postGasDirect<T>(
  action: string,
  payload: Record<string, unknown>
): Promise<T> {
  const webappUrl = process.env.GAS_WEBAPP_URL;
  const sharedSecret = process.env.GAS_SHARED_SECRET;

  if (!webappUrl || !sharedSecret) {
    throw new Error(
      "Konfigurasi GAS_WEBAPP_URL dan GAS_SHARED_SECRET belum diatur di environment server."
    );
  }

  const res = await fetch(webappUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      secret: sharedSecret,
      action,
      payload,
    }),
    cache: "no-store",
    redirect: "follow",
  });

  const text = await res.text();
  let parsed: GasEnvelope<T>;
  try {
    parsed = JSON.parse(text) as GasEnvelope<T>;
  } catch {
    throw new Error(`Respons GAS tidak valid (${res.status}): ${text.slice(0, 180)}`);
  }

  if (!parsed.ok) {
    throw new Error(parsed.error || "Permintaan ke Google Apps Script gagal.");
  }

  return parsed.data as T;
}

export async function callGas<T = unknown>(
  action: string,
  payload: Record<string, unknown> = {}
): Promise<T> {
  if (process.env.USE_IN_MEMORY_STORE === "true") {
    return (await dispatchInMemoryGas(action, payload)) as T;
  }

  const readTtl = READ_TTL_MS[action];
  if (readTtl && isGasCacheEnabled()) {
    const cacheKey = buildGasCacheKey(action, payload);
    return getOrFetchGasCached<T>(cacheKey, readTtl, () => postGasDirect<T>(action, payload));
  }

  const result = await postGasDirect<T>(action, payload);
  const toInvalidate = INVALIDATION_PREFIXES[action];
  if (toInvalidate) {
    invalidateGasCachePrefixes(toInvalidate);
  }
  return result;
}
