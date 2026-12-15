"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Download,
  Printer,
  QrCode,
  Ticket,
} from "lucide-react";
import { usePublicConfig } from "@/components/visitor/PublicConfigProvider";
import { StatusBadge } from "@/components/visitor/StatusBadge";
import { VisitorFooter } from "@/components/visitor/VisitorFooter";
import { VisitorHeader } from "@/components/visitor/VisitorHeader";
import { getClientTxCache, saveClientTxCache } from "@/lib/client-cache";
import { formatDateTimeMakassar, formatRupiah, paymentStatusLabel } from "@/lib/format";
import { resolveTransactionItems, visitorCategoryLabel } from "@/lib/ticket-pricing";
import type { TransactionView } from "@/lib/types";

export default function TagihanPembayaranPage() {
  const params = useParams<{ code: string }>();
  const { config } = usePublicConfig();
  const code = String(params?.code || "").toUpperCase();

  const [tx, setTx] = useState<TransactionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const qrisImageUrl = config?.settings?.qris_image_url || "";
  const qrisMerchantName =
    config?.settings?.qris_merchant_name || config?.settings?.venue_name || "Kolam Mandala";
  const venueName = config?.settings?.venue_name || "Kolam Mandala";

  const fetchTx = useCallback(async (background = false) => {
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
        throw new Error(json.error || "Tagihan transaksi tidak ditemukan.");
      }
      setTx(json.data);
      saveClientTxCache(json.data);
      setError(null);
      try {
        const key = "kolam_mandala_recent_codes";
        const prev = JSON.parse(window.localStorage.getItem(key) || "[]") as string[];
        const next = [
          json.data.transaction_code,
          ...prev.filter((c) => c !== json.data!.transaction_code),
        ].slice(0, 5);
        window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Abaikan
      }
    } catch (err) {
      if (!background) {
        setError(err instanceof Error ? err.message : "Gagal memuat tagihan transaksi.");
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
      void fetchTx(true);
      return;
    }
    void fetchTx(false);
  }, [code, fetchTx]);

  const isClosedError =
    tx &&
    tx.payment_status !== "LUNAS" &&
    tx.payment_status !== "MENUNGGU_PEMBAYARAN";

  return (
    <>
      <VisitorHeader />
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/beli-tiket"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#0B4D70] hover:text-[#083A56]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke Pembelian Tiket</span>
          </Link>

          {tx && !isClosedError && (
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] px-5 rounded-full border border-[#B8CFE0] bg-white hover:bg-[#E8F2F8] text-[#0B4D70] text-sm font-medium inline-flex items-center gap-2"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Cetak Tagihan</span>
            </button>
          )}
        </div>

        {loading ? (
          <div className="bg-white border border-[#D6E4EE] rounded-[20px] p-6 space-y-4 animate-pulse">
            <div className="h-6 w-48 bg-[#E8F2F8] rounded" />
            <div className="h-44 bg-[#F4F8FB] rounded-xl" />
          </div>
        ) : error && !tx ? (
          <div className="bg-white border border-[#FECACA] rounded-[20px] p-6 space-y-4">
            <div className="flex items-start gap-3 text-[#BA1A1A]">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h1 className="font-display font-semibold text-xl">Tagihan Tidak Ditemukan</h1>
                <p className="text-sm mt-1">{error}</p>
              </div>
            </div>
            <Link
              href="/cek-transaksi"
              className="min-h-[44px] px-5 rounded-full bg-[#0B4D70] text-white text-sm font-medium inline-flex items-center"
            >
              Cari Kode Transaksi Lain
            </Link>
          </div>
        ) : tx ? (
          <div className="print-card bg-white border border-[#D6E4EE] rounded-[20px] shadow-serenity overflow-hidden">
            {/* Header Tagihan */}
            <div className="bg-[#0B4D70] text-white px-6 py-5 sm:px-8 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#A9D2E8] uppercase tracking-wider">
                  Tagihan Pembayaran Tiket - {venueName}
                </p>
                <h1 className="font-mono-code text-xl sm:text-2xl font-bold text-white mt-0.5">
                  {tx.transaction_code}
                </h1>
              </div>
              <StatusBadge
                status={isClosedError ? tx.payment_status : "LUNAS"}
                label={isClosedError ? paymentStatusLabel(tx.payment_status) : "Tagihan Terbit"}
              />
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              {isClosedError ? (
                <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-2xl p-5 space-y-3 text-[#BA1A1A]">
                  <p className="font-semibold">Transaksi {paymentStatusLabel(tx.payment_status)}</p>
                  <p className="text-sm">
                    Transaksi ini sudah tidak berlaku. Silakan buat pembelian tiket baru.
                  </p>
                  <Link
                    href="/beli-tiket"
                    className="min-h-[44px] px-5 rounded-full bg-[#0B4D70] text-white text-sm font-medium inline-flex items-center"
                  >
                    Beli Tiket Baru
                  </Link>
                </div>
              ) : (
                <>
                  {/* Rincian Tagihan & Nominal yang Harus Dibayarkan */}
                  <section className="space-y-4">
                    <div className="bg-[#F4F8FB] border border-[#D6E4EE] rounded-2xl p-4 text-sm space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-3 border-b border-[#D6E4EE]">
                        <div>
                          <p className="text-xs text-[#4B6273]">Kategori Pengunjung</p>
                          <p className="font-semibold text-[#162633] mt-0.5">
                            {tx.visitor_category
                              ? visitorCategoryLabel(tx.visitor_category)
                              : tx.ticket_label_snapshot}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-[#4B6273]">Waktu Pemesanan</p>
                          <p className="font-medium text-[#162633] mt-0.5">
                            {formatDateTimeMakassar(tx.created_at)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-[#4B6273]">Metode Pembayaran</p>
                          <p className="font-semibold text-[#0B4D70] mt-0.5">
                            {tx.payment_method === "TUNAI" ? "Tunai di Loket" : "QRIS"}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#15658C]">
                          Rincian Tiket ({tx.visitor_count} pengunjung)
                        </p>
                        <ul className="divide-y divide-[#D6E4EE]">
                          {resolveTransactionItems(tx).map((item, idx) => (
                            <li
                              key={`${item.tier_key}-${idx}`}
                              className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                            >
                              <div>
                                <p className="font-semibold text-[#162633]">{item.label}</p>
                                <p className="text-xs text-[#4B6273] tabular-nums">
                                  {item.quantity} orang x {formatRupiah(item.unit_price)}
                                </p>
                              </div>
                              <p className="font-semibold text-[#162633] tabular-nums">
                                {formatRupiah(item.subtotal)}
                              </p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="bg-[#E8F2F8] border border-[#B8CFE0] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wider text-[#15658C]">
                          Hasil yang Harus Dibayarkan
                        </p>
                        <p className="text-xs text-[#4B6273] mt-0.5">
                          Total tagihan resmi untuk {tx.visitor_count} tiket masuk
                        </p>
                      </div>
                      <p className="font-display font-bold text-3xl text-[#0B4D70] tabular-nums">
                        {formatRupiah(tx.total_amount)}
                      </p>
                    </div>
                  </section>

                  {/* Detail Pembayaran Sesuai Metode */}
                  {tx.payment_method === "TUNAI" ? (
                    <section className="border border-[#D6E4EE] bg-[#F4F8FB] rounded-2xl p-5 space-y-2">
                      <div className="flex items-center gap-2 font-semibold text-[#0B4D70]">
                        <Banknote className="w-5 h-5" aria-hidden="true" />
                        <span>Tagihan Pembayaran Tunai</span>
                      </div>
                      <p className="text-sm text-[#162633] leading-relaxed">
                        Silakan lakukan pembayaran tunai sebesar{" "}
                        <strong className="tabular-nums">{formatRupiah(tx.total_amount)}</strong> di loket masuk dengan menunjukkan kode transaksi{" "}
                        <strong className="font-mono-code text-[#0B4D70]">{tx.transaction_code}</strong>.
                      </p>
                    </section>
                  ) : (
                    <section className="border border-[#D6E4EE] bg-[#F4F8FB] rounded-2xl p-6 flex flex-col items-center text-center space-y-4">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B4D70] bg-[#E8F2F8] border border-[#B8CFE0] px-3.5 py-1 rounded-full">
                        <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>QRIS {qrisMerchantName}</span>
                      </span>
                      <p className="text-sm text-[#4B6273] max-w-md">
                        Pindai kode QRIS di bawah untuk membayar tagihan sebesar{" "}
                        <strong className="text-[#162633] tabular-nums">
                          {formatRupiah(tx.total_amount)}
                        </strong>
                        .
                      </p>

                      {qrisImageUrl ? (
                        <div className="space-y-3 flex flex-col items-center">
                          <img
                            src={qrisImageUrl}
                            alt={`QRIS Pembayaran ${qrisMerchantName}`}
                            width={260}
                            height={260}
                            className="w-[260px] max-w-full h-auto rounded-2xl border border-[#D6E4EE] bg-white p-2.5"
                          />
                          <a
                            href={qrisImageUrl}
                            download={`QRIS-${tx.transaction_code}.png`}
                            className="no-print min-h-[44px] px-5 rounded-full border border-[#B8CFE0] bg-white hover:bg-[#E8F2F8] text-[#0B4D70] text-xs font-medium inline-flex items-center gap-2"
                          >
                            <Download className="w-4 h-4" aria-hidden="true" />
                            <span>Unduh Gambar QRIS</span>
                          </a>
                        </div>
                      ) : (
                        <div className="w-full max-w-xs border border-dashed border-[#B8CFE0] rounded-2xl p-5 bg-white text-xs text-[#4B6273] space-y-1">
                          <p className="font-semibold text-[#162633]">[LAMPIRAN GAMBAR QRIS]</p>
                          <p>
                            Gambar QRIS belum diunggah pengelola di Pengaturan Admin. Gunakan nominal tagihan{" "}
                            <strong className="text-[#162633] tabular-nums">
                              {formatRupiah(tx.total_amount)}
                            </strong>{" "}
                            di atas saat membayar.
                          </p>
                        </div>
                      )}
                    </section>
                  )}

                  {/* Tiket Langsung Tervalidasi Tanpa Menunggu Konfirmasi Admin */}
                  <section className="no-print border border-[#B8CFE0] bg-[#E8F2F8]/70 rounded-2xl p-5 space-y-3">
                    <div className="flex items-center gap-2 text-[#0B4D70] font-semibold text-base">
                      <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                      <span>Tiket Masuk Otomatis Tervalidasi ({tx.tickets.length} QR Tiket)</span>
                    </div>
                    <p className="text-sm text-[#4B6273]">
                      Pembelian Anda telah tercatat dan seluruh tiket otomatis tervalidasi tanpa perlu menunggu konfirmasi admin.
                    </p>
                    <div className="flex flex-wrap gap-3 pt-1">
                      <Link
                        href={`/tiket/${tx.transaction_code}`}
                        className="min-h-[46px] px-6 rounded-full bg-[#0B4D70] hover:bg-[#083A56] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
                      >
                        <Ticket className="w-4 h-4" aria-hidden="true" />
                        <span>Buka Tiket Masuk ({tx.tickets.length} QR)</span>
                      </Link>
                      <Link
                        href={`/status/${tx.transaction_code}`}
                        className="min-h-[46px] px-5 rounded-full bg-white border border-[#B8CFE0] text-[#0B4D70] text-sm font-medium inline-flex items-center"
                      >
                        Lihat Bukti Transaksi
                      </Link>
                    </div>
                  </section>
                </>
              )}
            </div>
          </div>
        ) : null}
      </main>
      <VisitorFooter />
    </>
  );
}
