"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertCircle, ArrowLeft, Lock, Printer } from "lucide-react";
import { usePublicConfig } from "@/components/visitor/PublicConfigProvider";
import { QrCodeImage } from "@/components/visitor/QrCodeImage";
import { StatusBadge } from "@/components/visitor/StatusBadge";
import { VisitorFooter } from "@/components/visitor/VisitorFooter";
import { VisitorHeader } from "@/components/visitor/VisitorHeader";
import { getClientTxCache, saveClientTxCache } from "@/lib/client-cache";
import {
  formatDateTimeMakassar,
  formatRupiah,
  paymentStatusLabel,
  ticketStatusLabel,
} from "@/lib/format";
import type { TransactionView } from "@/lib/types";

export default function TiketDigitalPage() {
  const params = useParams<{ code: string }>();
  const { config } = usePublicConfig();
  const code = String(params?.code || "").toUpperCase();
  const venueName = config?.settings?.venue_name || "Kolam Mandala";

  const [tx, setTx] = useState<TransactionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTx = useCallback(async (background = false) => {
    if (!code) return;
    if (!background) {
      setLoading(true);
    }
    try {
      const res = await fetch(`/api/public/transactions/${encodeURIComponent(code)}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as { ok: boolean; data?: TransactionView; error?: string };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Transaksi tidak ditemukan.");
      }
      setTx(json.data);
      saveClientTxCache(json.data);
      setError(null);
    } catch (err) {
      if (!background) {
        setError(err instanceof Error ? err.message : "Gagal memuat tiket digital.");
      }
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    const cached = getClientTxCache(code);
    if (cached) {
      setTx(cached);
      setLoading(false);
      void loadTx(true);
      return;
    }
    void loadTx(false);
  }, [code, loadTx]);

  const isPaid = tx?.payment_status === "LUNAS";

  return (
    <>
      <VisitorHeader />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/status/${code}`}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#0B4D70] hover:text-[#083A56]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke Bukti Transaksi</span>
          </Link>

          {isPaid && tx && tx.tickets.length > 0 && (
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] px-5 rounded-full border border-[#B8CFE0] bg-white hover:bg-[#E8F2F8] text-[#0B4D70] text-sm font-medium inline-flex items-center gap-2"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Cetak Semua Tiket</span>
            </button>
          )}
        </div>

        {loading ? (
          <div className="bg-white border border-[#D6E4EE] rounded-[20px] p-6 h-56 animate-pulse" />
        ) : error || !tx ? (
          <div className="bg-white border border-[#FECACA] rounded-[20px] p-6 flex items-start gap-3 text-[#BA1A1A]">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h1 className="font-display font-semibold text-xl">Tiket Tidak Ditemukan</h1>
              <p className="text-sm mt-1">{error}</p>
            </div>
          </div>
        ) : !isPaid ? (
          <div className="bg-white border border-[#C4A46B] rounded-[20px] p-6 space-y-4">
            <div className="flex items-start gap-3 text-[#8F733F]">
              <Lock className="w-6 h-6 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h1 className="font-display font-semibold text-2xl text-[#162633]">
                  Tiket Digital Belum Aktif
                </h1>
                <p className="text-sm text-[#4B6273]">
                  Status transaksi{" "}
                  <span className="font-mono-code font-bold text-[#0B4D70]">{tx.transaction_code}</span> adalah{" "}
                  <strong>{paymentStatusLabel(tx.payment_status)}</strong>. QR Code tiket hanya aktif setelah pembayaran lunas.
                </p>
              </div>
            </div>
            <Link
              href={`/pembayaran/${tx.transaction_code}`}
              className="min-h-[44px] px-5 rounded-full bg-[#0B4D70] text-white text-sm font-medium inline-flex items-center"
            >
              Buka Halaman Pembayaran
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="space-y-1.5 border-b border-[#D6E4EE] pb-4">
              <span className="text-xs font-medium uppercase tracking-wider text-[#15658C]">
                QR Verifikasi Masuk
              </span>
              <h1 className="font-display font-semibold text-3xl text-[#162633]">
                Tiket Digital {venueName}
              </h1>
              <p className="text-sm text-[#4B6273]">
                Transaksi <span className="font-mono-code font-bold text-[#0B4D70]">{tx.transaction_code}</span> ({tx.visitor_count} pengunjung: {tx.ticket_label_snapshot}). Tiket telah tervalidasi otomatis dan dapat ditunjukkan di pintu masuk.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {tx.tickets.map((t, index) => (
                <article
                  key={t.ticket_id}
                  className="print-card bg-white border border-[#D6E4EE] rounded-[20px] shadow-serenity p-6 flex flex-col items-center text-center gap-4"
                >
                  <div className="w-full flex items-center justify-between border-b border-[#D6E4EE] pb-3.5 gap-2">
                    <div className="text-left">
                      <p className="text-xs text-[#4B6273]">
                        Pengunjung #{index + 1} dari {tx.tickets.length}
                      </p>
                      <p className="font-mono-code font-bold text-[#0B4D70] text-base">
                        {t.ticket_code}
                      </p>
                      {t.ticket_type_label ? (
                        <p className="text-xs font-semibold text-[#162633] mt-0.5">
                          {t.ticket_type_label}
                          {t.unit_price_snapshot && t.unit_price_snapshot > 0
                            ? ` (${formatRupiah(t.unit_price_snapshot)})`
                            : ""}
                        </p>
                      ) : null}
                    </div>
                    <StatusBadge
                      status={t.ticket_status}
                      label={ticketStatusLabel(t.ticket_status)}
                    />
                  </div>

                  {t.qr_token ? (
                    <QrCodeImage
                      value={t.qr_token}
                      label={`QR Code Tiket ${t.ticket_code}`}
                      filename={`${t.ticket_code}.png`}
                    />
                  ) : null}

                  <p className="text-xs text-[#4B6273]">
                    {t.used_at
                      ? `Tervalidasi otomatis pada: ${formatDateTimeMakassar(t.used_at)}`
                      : "Berlaku untuk 1 kali pemindaian masuk kolam."}
                  </p>
                </article>
              ))}
            </div>
          </div>
        )}
      </main>
      <VisitorFooter />
    </>
  );
}
