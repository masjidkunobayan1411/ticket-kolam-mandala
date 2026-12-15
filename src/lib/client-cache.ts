import type { PublicConfigData } from "@/components/visitor/PublicConfigProvider";
import type { AdminRole, TransactionView } from "./types";

const CONFIG_KEY = "kolam_mandala_cfg_v1";
const ADMIN_KEY = "kolam_mandala_adm_v1";
const TX_KEY_PREFIX = "kolam_mandala_tx_v1_";

interface TimedBox<T> {
  value: T;
  savedAt: number;
}

let memoryConfig: TimedBox<PublicConfigData> | null = null;
let memoryAdmin: TimedBox<{ admin_id: string; username: string; role: AdminRole }> | null = null;
const memoryTx = new Map<string, TimedBox<TransactionView>>();

function readStorage<T>(key: string, maxAgeMs: number): TimedBox<T> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TimedBox<T>;
    if (!parsed || typeof parsed.savedAt !== "number") return null;
    if (Date.now() - parsed.savedAt > maxAgeMs) {
      window.sessionStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStorage<T>(key: string, box: TimedBox<T>): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(box));
  } catch {
    // Abaikan jika storage penuh
  }
}

export function getClientPublicConfigCache(
  maxAgeMs = 120_000
): { data: PublicConfigData; ageMs: number } | null {
  if (memoryConfig && Date.now() - memoryConfig.savedAt <= maxAgeMs) {
    return { data: memoryConfig.value, ageMs: Date.now() - memoryConfig.savedAt };
  }
  const stored = readStorage<PublicConfigData>(CONFIG_KEY, maxAgeMs);
  if (stored) {
    memoryConfig = stored;
    return { data: stored.value, ageMs: Date.now() - stored.savedAt };
  }
  return null;
}

export function saveClientPublicConfigCache(data: PublicConfigData): void {
  const box = { value: data, savedAt: Date.now() };
  memoryConfig = box;
  writeStorage(CONFIG_KEY, box);
}

export function clearClientPublicConfigCache(): void {
  memoryConfig = null;
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem(CONFIG_KEY);
    } catch {
      // Abaikan
    }
  }
}

export function getClientAdminCache(
  maxAgeMs = 300_000
): { admin_id: string; username: string; role: AdminRole } | null {
  if (memoryAdmin && Date.now() - memoryAdmin.savedAt <= maxAgeMs) {
    return memoryAdmin.value;
  }
  const stored = readStorage<{ admin_id: string; username: string; role: AdminRole }>(
    ADMIN_KEY,
    maxAgeMs
  );
  if (stored) {
    memoryAdmin = stored;
    return stored.value;
  }
  return null;
}

export function saveClientAdminCache(admin: {
  admin_id: string;
  username: string;
  role: AdminRole;
}): void {
  const box = { value: admin, savedAt: Date.now() };
  memoryAdmin = box;
  writeStorage(ADMIN_KEY, box);
}

export function clearClientAdminCache(): void {
  memoryAdmin = null;
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem(ADMIN_KEY);
    } catch {
      // Abaikan
    }
  }
}

export function getClientTxCache(code: string, maxAgeMs = 60_000): TransactionView | null {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  const mem = memoryTx.get(normalized);
  if (mem && Date.now() - mem.savedAt <= maxAgeMs) {
    return mem.value;
  }
  const stored = readStorage<TransactionView>(`${TX_KEY_PREFIX}${normalized}`, maxAgeMs);
  if (stored) {
    memoryTx.set(normalized, stored);
    return stored.value;
  }
  return null;
}

export function saveClientTxCache(tx: TransactionView): void {
  const normalized = String(tx.transaction_code || "").trim().toUpperCase();
  if (!normalized) return;
  const box = { value: tx, savedAt: Date.now() };
  memoryTx.set(normalized, box);
  writeStorage(`${TX_KEY_PREFIX}${normalized}`, box);
}
