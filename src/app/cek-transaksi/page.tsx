"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Search } from "lucide-react";
import { VisitorFooter } from "@/components/visitor/VisitorFooter";
import { VisitorHeader } from "@/components/visitor/VisitorHeader";
import { saveClientTxCache } from "@/lib/client-cache";
import type { TransactionView } from "@/lib/types";

export default function CekTransaksiPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recentCodes, setRecentCodes] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem("kolam_mandala_recent_codes") || "[]") as string[];
      if (Array.isArray(saved)) setRecentCodes(saved);
    } catch {
      // Abaikan
    }
  }, []);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) {
      setError("Masukkan kode transaksi terlebih dahulu.");
      return;
    }
    setSearching(true);
    setError(null);

    try {
      const res = await fetch(`/api/public/transactions/${encodeURIComponent(cleaned)}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as { ok: boolean; data?: TransactionView; error?: string };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Kode transaksi tidak ditemukan.");
      }
      saveClientTxCache(json.data);
      router.push(`/status/${cleaned}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transaksi tidak ditemukan.");
      setSearching(false);
    }
  }

  return (
    <>
      <VisitorHeader />
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="space-y-2 border-b border-[#D6E4EE] pb-5">
          <span className="text-xs font-medium uppercase tracking-wider text-[#15658C]">
            Pelacakan Pesanan
          </span>
          <h1 className="font-display font-semibold text-3xl text-[#162633]">
            Cek Status Transaksi
          </h1>
          <p className="text-sm text-[#4B6273]">
            Masukkan Kode Transaksi Anda (contoh: <span className="font-mono-code">KML-20261204-XXXXXX</span>) untuk melihat status pembayaran, lampiran QRIS, dan tiket masuk.
          </p>
        </div>

        <form
          onSubmit={handleSearch}
          className="bg-white border border-[#D6E4EE] rounded-[20px] shadow-serenity p-6 space-y-4"
        >
          <div className="space-y-2">
            <label htmlFor="tx-code-input" className="block text-sm font-medium text-[#162633]">
              Kode Transaksi
            </label>
            <input
              id="tx-code-input"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Contoh: KML-20261204-A1B2C3"
              className="w-full min-h-[48px] px-4 rounded-xl border border-[#B8CFE0] bg-[#F4F8FB] font-mono-code text-sm uppercase text-[#162633]"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="bg-[#FEF2F2] border border-[#FECACA] text-[#BA1A1A] rounded-xl p-3 text-sm flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={searching}
            className="w-full min-h-[48px] rounded-full bg-[#0B4D70] hover:bg-[#083A56] disabled:bg-[#B8CFE0] text-white font-medium text-sm inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span>{searching ? "Mencari Transaksi..." : "Cek Status Transaksi"}</span>
          </button>
        </form>

        {recentCodes.length > 0 && (
          <section className="bg-white border border-[#D6E4EE] rounded-[20px] p-6 space-y-3">
            <h2 className="text-sm font-semibold text-[#162633]">Riwayat Kode di Perangkat Ini</h2>
            <div className="space-y-2">
              {recentCodes.map((c) => (
                <Link
                  key={c}
                  href={`/status/${c}`}
                  className="min-h-[44px] px-4 rounded-xl border border-[#D6E4EE] bg-[#F4F8FB] hover:border-[#0B4D70] hover:bg-[#E8F2F8] flex items-center justify-between text-sm font-mono-code font-semibold text-[#0B4D70]"
                >
                  <span>{c}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
      <VisitorFooter />
    </>
  );
}
