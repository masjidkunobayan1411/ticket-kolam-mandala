"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import {
  getClientPublicConfigCache,
  saveClientPublicConfigCache,
} from "@/lib/client-cache";
import type { TicketPrices } from "@/lib/types";

export interface PublicConfigData {
  settings: Record<string, string>;
  ticket_prices?: TicketPrices;
  ticket_price: number;
  ticket_label: string;
  payment_gateway: {
    mode: string;
    is_test_mode: boolean;
    provider: string;
  };
}

interface PublicConfigContextValue {
  config: PublicConfigData | null;
  loading: boolean;
  error: string | null;
  refreshConfig: () => Promise<void>;
}

const PublicConfigContext = createContext<PublicConfigContextValue | null>(null);

export function PublicConfigProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminRoute = Boolean(pathname && pathname.startsWith("/admin"));

  const [config, setConfig] = useState<PublicConfigData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshConfig = useCallback(async (background = false) => {
    if (!background) {
      setLoading(true);
    }
    setError(null);
    try {
      const res = await fetch("/api/public/config", { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean; data?: PublicConfigData; error?: string };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Gagal memuat konfigurasi tiket Kolam Mandala.");
      }
      setConfig(json.data);
      saveClientPublicConfigCache(json.data);
    } catch (err) {
      if (!background) {
        setError(err instanceof Error ? err.message : "Terjadi kesalahan saat memuat konfigurasi.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdminRoute) {
      setLoading(false);
      return;
    }

    const cached = getClientPublicConfigCache(120_000);
    if (cached) {
      setConfig(cached.data);
      setLoading(false);
      if (cached.ageMs > 25_000) {
        void refreshConfig(true);
      }
      return;
    }

    void refreshConfig(false);
  }, [isAdminRoute, refreshConfig]);

  const forceRefresh = useCallback(() => refreshConfig(false), [refreshConfig]);

  const value = useMemo(
    () => ({ config, loading, error, refreshConfig: forceRefresh }),
    [config, loading, error, forceRefresh]
  );

  return <PublicConfigContext.Provider value={value}>{children}</PublicConfigContext.Provider>;
}

export function usePublicConfig() {
  const ctx = useContext(PublicConfigContext);
  if (!ctx) {
    throw new Error("usePublicConfig harus digunakan di dalam PublicConfigProvider.");
  }
  return ctx;
}
