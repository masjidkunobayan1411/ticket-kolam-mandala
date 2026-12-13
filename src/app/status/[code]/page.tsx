"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertCircle, Home, Printer, QrCode, Ticket } from "lucide-react";
import { usePublicConfig } from "@/components/visitor/PublicConfigProvider";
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
import { resolveTransactionItems } from "@/lib/ticket-pricing";
import type { TransactionView } from "@/lib/types";
import { resolveBrandLogoUrl } from "@/lib/brand";

export default function StatusTransaksiPage() {
  const params = useParams<{ code: string }>();
  const { config } = usePublicConfig();
  const code = String(params?.code || "").toUpperCase();
  const venueName = config?.settings?.venue_name || "Kolam Mandala";
  const logoUrl = resolveBrandLogoUrl(config?.settings?.logo_url);

  const [tx, setTx] = useState<TransactionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTransaction = useCallback(async (background = false) => {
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
        setError(err instanceof Error ? err.message : "Gagal memuat bukti transaksi.");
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
      void loadTransaction(true);
      return;
    }
    void loadTransaction(false);
  }, [code, loadTransaction]);

  const isPaid = tx?.payment_status === "LUNAS";
  const isClosed =
    tx?.payment_status === "DIBATALKAN" ||
    tx?.payment_status === "KEDALUWARSA" ||
    tx?.payment_status === "GAGAL";

  return (
    <>
      <VisitorHeader />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        {loading ? (
          <div className="bg-white border border-[#D6E4EE] rounded-[20px] p-6 space-y-4 animate-pulse">
            <div className="h-7 w-56 bg-[#E8F2F8] rounded" />
            <div className="h-40 bg-[#F4F8FB] rounded-xl" />
          </div>
        ) : error || !tx ? (
          <div className="bg-white border border-[#FECACA] rounded-[20px] p-6 space-y-4">
            <div className="flex items-start gap-3 text-[#BA1A1A]">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h1 className="font-display font-semibold text-xl">Bukti Transaksi Tidak Ditemukan</h1>
                <p className="text-sm mt-1">{error}</p>
              </div>
            </div>
            <Link
              href="/cek-transaksi"
              className="min-h-[44px] px-5 rounded-full bg-[#0B4D70] text-white text-sm font-medium inline-flex items-center"
            >
              Cari Kode Transaksi
            </Link>
          </div>
        ) : (
          <>
            <article className="print-card bg-white border border-[#D6E4EE] rounded-[20px] shadow-serenity overflow-hidden">
              <div className="bg-[#0B4D70] text-white px-6 py-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img
                    src={logoUrl}
                    alt={`Logo ${venueName}`}
                    width={48}
                    height={48}
                    className="w-12 h-12 object-contain bg-transparent drop-shadow-[0_0_8px_rgba(255,255,255,0.4)] shrink-0"
                  />
                  <div>
                    <p className="text-xs text-[#A9D2E8] uppercase tracking-wider font-medium">
                      Bukti Transaksi Tiket
                    </p>
                    <h1 className="font-display font-semibold text-xl text-white">{venueName}</h1>
                  </div>
                </div>
                <StatusBadge
                  status={isClosed ? tx.payment_status : "LUNAS"}
                  label={isClosed ? paymentStatusLabel(tx.payment_status) : "Tagihan Terbit"}
                />
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F4F8FB] border border-[#D6E4EE] rounded-2xl p-4">
                  <div>
                    <p className="text-xs text-[#4B6273]">Kode Transaksi</p>
                    <p className="font-mono-code text-lg font-bold text-[#0B4D70]">
                      {tx.transaction_code}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#4B6273]">Waktu Transaksi</p>
                    <p className="text-sm font-medium text-[#162633]">
                      {formatDateTimeMakassar(tx.created_at)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#4B6273]">Metode Pembayaran</p>
                    <p className="text-sm font-medium text-[#162633]">
                      {tx.payment_method === "TUNAI" ? "Tunai di Loket" : "QRIS"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#4B6273]">Total yang Harus Dibayarkan</p>
                    <p className="font-display text-base font-bold text-[#0B4D70] tabular-nums">
                      {formatRupiah(tx.total_amount)}
                    </p>
                  </div>
                </div>

                {!isClosed && (
                  <div className="no-print bg-[#E8F2F8] border border-[#B8CFE0] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                    <div className="space-y-0.5">
                      <p className="font-semibold text-[#0B4D70]">Tagihan &amp; Tiket Tersedia</p>
                      <p className="text-xs text-[#4B6273]">
                        {tx.payment_method === "QRIS"
                          ? "Buka halaman tagihan jika ingin melihat atau mengunduh ulang gambar QRIS."
                          : "Simpan kode transaksi dan nominal tagihan di atas untuk pembayaran di loket."}
                      </p>
                    </div>
                    <Link
                      href={`/pembayaran/${tx.transaction_code}`}
                      className="min-h-[42px] px-4 rounded-full bg-white border border-[#B8CFE0] text-[#0B4D70] font-medium text-xs inline-flex items-center gap-1.5"
                    >
                      <Ticket className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{tx.payment_method === "QRIS" ? "Lihat Tagihan & QRIS" : "Lihat Detail Tagihan"}</span>
                    </Link>
                  </div>
                )}

                <section className="space-y-3">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#15658C]">
                    Rincian Tiket Pengunjung
                  </h2>
                  <div className="border border-[#D6E4EE] rounded-2xl overflow-hidden">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-[#F4F8FB] border-b border-[#D6E4EE] text-[#4B6273]">
                        <tr>
                          <th className="py-3 px-4 font-medium">Tiket</th>
                          <th className="py-3 px-3 font-medium text-right">Pengunjung</th>
                          <th className="py-3 px-3 font-medium text-right">Harga Satuan</th>
                          <th className="py-3 px-4 font-medium text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#D6E4EE]">
                        {resolveTransactionItems(tx).map((item, idx) => (
                          <tr key={`${item.tier_key}-${idx}`}>
                            <td className="py-3.5 px-4 font-semibold text-[#162633]">
                              {item.label}
                            </td>
                            <td className="py-3.5 px-3 text-right tabular-nums font-medium">
                              {item.quantity} orang
                            </td>
                            <td className="py-3.5 px-3 text-right tabular-nums">
                              {formatRupiah(item.unit_price)}
                            </td>
                            <td className="py-3.5 px-4 text-right tabular-nums font-bold text-[#0B4D70]">
                              {formatRupiah(item.subtotal)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      {isPaid && tx.payment_method === "TUNAI" && tx.payment ? (
                        <tfoot className="bg-[#F4F8FB] border-t border-[#D6E4EE]">
                          <tr>
                            <td colSpan={4} className="py-2.5 px-4 text-xs text-[#4B6273] text-right tabular-nums">
                              Tunai diterima: {formatRupiah(tx.payment.amount_received)} | Kembalian:{" "}
                              {formatRupiah(tx.payment.change_amount)}
                            </td>
                          </tr>
                        </tfoot>
                      ) : null}
                    </table>
                  </div>
                </section>

                <section className="space-y-2.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#15658C]">
                    Daftar Kode Tiket ({tx.tickets.length} tiket)
                  </h2>
                  <div className="space-y-2">
                    {tx.tickets.map((t, idx) => (
                      <div
                        key={t.ticket_id}
                        className="border border-[#D6E4EE] bg-[#F4F8FB] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <p className="text-xs text-[#4B6273]">
                            Pengunjung #{idx + 1}
                            {t.ticket_type_label ? ` (${t.ticket_type_label})` : ""}
                          </p>
                          <p className="font-mono-code text-sm font-bold text-[#162633]">
                            {t.ticket_code}
                          </p>
                        </div>
                        <StatusBadge
                          status={t.ticket_status}
                          label={ticketStatusLabel(t.ticket_status)}
                        />
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </article>

            <div className="no-print flex flex-wrap gap-3">
              {isPaid && (
                <Link
                  href={`/tiket/${tx.transaction_code}`}
                  className="min-h-[46px] px-6 rounded-full bg-[#0B4D70] hover:bg-[#083A56] text-white font-medium text-sm inline-flex items-center gap-2 transition-colors"
                >
                  <QrCode className="w-4 h-4" aria-hidden="true" />
                  <span>Lihat Tiket Digital (QR Code)</span>
                </Link>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[46px] px-6 rounded-full border border-[#B8CFE0] bg-white hover:bg-[#E8F2F8] text-[#0B4D70] font-medium text-sm inline-flex items-center gap-2 transition-colors"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>Cetak Bukti Transaksi</span>
              </button>

              <Link
                href="/"
                className="min-h-[46px] px-6 rounded-full border border-[#B8CFE0] bg-white hover:bg-[#F4F8FB] text-[#162633] font-medium text-sm inline-flex items-center gap-2"
              >
                <Home className="w-4 h-4" aria-hidden="true" />
                <span>Kembali ke Beranda</span>
              </Link>
            </div>
          </>
        )}
      </main>
      <VisitorFooter />
    </>
  );
}
