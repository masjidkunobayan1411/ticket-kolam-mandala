"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, Banknote, Ban, CheckCircle2, Eye, QrCode, RefreshCw, Search, X } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { StatusBadge } from "@/components/visitor/StatusBadge";
import { formatDateTimeMakassar, formatRupiah, paymentStatusLabel } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { parseTicketBreakdownJson, visitorCategoryLabel } from "@/lib/ticket-pricing";

interface AdminTxRow {
  transaction_id: string;
  transaction_code: string;
  transaction_date: string;
  visitor_category?: string;
  ticket_breakdown_json?: string;
  ticket_label_snapshot: string;
  visitor_count: number;
  unit_price_snapshot: number;
  total_amount: number;
  payment_method: "TUNAI" | "QRIS";
  payment_status: string;
  transaction_status: string;
  created_at: string;
}

export default function AdminTransaksiPage() {
  const [rows, setRows] = useState<AdminTxRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [methodFilter, setMethodFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [detailTarget, setDetailTarget] = useState<AdminTxRow | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<AdminTxRow | null>(null);
  const [amountReceived, setAmountReceived] = useState(0);
  const [qrisRef, setQrisRef] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadRows = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (statusFilter) qs.set("payment_status", statusFilter);
      if (methodFilter) qs.set("payment_method", methodFilter);
      if (dateFrom) qs.set("date_from", dateFrom);
      if (dateTo) qs.set("date_to", dateTo);

      const res = await fetch(`/api/admin/transactions?${qs.toString()}`, { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean; data?: AdminTxRow[]; error?: string };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Gagal memuat transaksi.");
      }
      setRows(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, methodFilter, dateFrom, dateTo]);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDetailTarget(null);
        setConfirmTarget(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function handleConfirmPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmTarget || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const body =
        confirmTarget.payment_method === "TUNAI"
          ? { transaction_code: confirmTarget.transaction_code, amount_received: amountReceived }
          : {
              transaction_code: confirmTarget.transaction_code,
              payment_reference: qrisRef.trim() || undefined,
            };

      const res = await fetch("/api/admin/payments/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Gagal mengonfirmasi pembayaran.");
      }
      setFeedback(
        confirmTarget.payment_method === "TUNAI"
          ? `Pembayaran tunai ${confirmTarget.transaction_code} dikonfirmasi LUNAS. Kembalian: ${formatRupiah(
              Math.max(0, amountReceived - confirmTarget.total_amount)
            )}.`
          : `Pembayaran QRIS ${confirmTarget.transaction_code} diverifikasi LUNAS.`
      );
      setConfirmTarget(null);
      await loadRows();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses konfirmasi.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelTx(tx: AdminTxRow) {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/transactions/${encodeURIComponent(tx.transaction_id)}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Dibatalkan petugas melalui daftar transaksi" }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Gagal membatalkan transaksi.");
      }
      setFeedback(`Transaksi ${tx.transaction_code} dibatalkan.`);
      await loadRows();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membatalkan transaksi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AdminShell
      title="Manajemen Transaksi & Konfirmasi Pembayaran"
      subtitle="Pantau pembelian tiket pengunjung, konfirmasi Tunai maupun verifikasi QRIS, dan kelola status"
    >
      {(admin) => {
        const canConfirm = hasPermission(admin.role, "payments:confirm");
        const canCancel = hasPermission(admin.role, "transactions:cancel");

        return (
          <div className="space-y-5">
            <section className="bg-white border border-[#D6E4EE] rounded-[20px] p-5 space-y-3 shadow-serenity">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                <div className="relative lg:col-span-2">
                  <Search className="w-4 h-4 text-[#4B6273] absolute left-3.5 top-3.5" aria-hidden="true" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari kode transaksi..."
                    aria-label="Cari kode transaksi"
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#D6E4EE] bg-[#F4F8FB] text-xs font-mono-code uppercase text-[#162633]"
                  />
                </div>
                <select
                  aria-label="Filter status pembayaran"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="min-h-[44px] px-3.5 rounded-xl border border-[#D6E4EE] text-xs font-semibold bg-[#F4F8FB] text-[#162633]"
                >
                  <option value="">Semua Status</option>
                  <option value="MENUNGGU_PEMBAYARAN">Menunggu Pembayaran</option>
                  <option value="LUNAS">Lunas</option>
                  <option value="KEDALUWARSA">Kedaluwarsa</option>
                  <option value="GAGAL">Gagal</option>
                  <option value="DIBATALKAN">Dibatalkan</option>
                </select>
                <select
                  aria-label="Filter metode pembayaran"
                  value={methodFilter}
                  onChange={(e) => setMethodFilter(e.target.value)}
                  className="min-h-[44px] px-3.5 rounded-xl border border-[#D6E4EE] text-xs font-semibold bg-[#F4F8FB] text-[#162633]"
                >
                  <option value="">Semua Metode</option>
                  <option value="TUNAI">Tunai</option>
                  <option value="QRIS">QRIS</option>
                </select>
                <button
                  type="button"
                  onClick={() => void loadRows()}
                  className="min-h-[44px] px-4 rounded-full bg-[#0B4D70] hover:bg-[#083A56] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Terapkan</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label className="flex items-center gap-1.5">
                  <span className="text-[#4B6273] font-semibold">Dari:</span>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="min-h-[36px] px-3 rounded-xl border border-[#D6E4EE] bg-[#F4F8FB] text-[#162633]"
                  />
                </label>
                <label className="flex items-center gap-1.5">
                  <span className="text-[#4B6273] font-semibold">Sampai:</span>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="min-h-[36px] px-3 rounded-xl border border-[#D6E4EE] bg-[#F4F8FB] text-[#162633]"
                  />
                </label>
              </div>
            </section>

            {feedback && (
              <div className="bg-[#E8F2F8] border border-[#B8CFE0] text-[#0B4D70] rounded-2xl p-3.5 text-sm font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>{feedback}</span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="bg-[#FEF2F2] border border-[#FECACA] text-[#BA1A1A] rounded-2xl p-3.5 text-sm flex items-center gap-2"
              >
                <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="bg-white border border-[#D6E4EE] rounded-[20px] overflow-hidden shadow-serenity">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#F4F8FB] border-b border-[#D6E4EE] text-xs text-[#4B6273]">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Kode &amp; Waktu</th>
                      <th className="py-3 px-4 font-semibold text-center">Pengunjung</th>
                      <th className="py-3 px-4 font-semibold text-right">Total</th>
                      <th className="py-3 px-4 font-semibold">Metode &amp; Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6E4EE]">
                    {loading ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-xs text-[#4B6273]">
                          Memuat daftar transaksi...
                        </td>
                      </tr>
                    ) : rows.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-xs text-[#4B6273]">
                          Belum ada transaksi tiket yang cocok dengan filter.
                        </td>
                      </tr>
                    ) : (
                      rows.map((tx) => (
                        <tr key={tx.transaction_id} className="hover:bg-[#F4F8FB]/60 transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-mono-code font-bold text-[#0B4D70]">
                              {tx.transaction_code}
                            </p>
                            <p className="text-[11px] text-[#4B6273]">
                              {formatDateTimeMakassar(tx.created_at)}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <p className="tabular-nums font-bold text-[#162633]">
                              {tx.visitor_count} orang
                            </p>
                            <p className="text-[11px] text-[#4B6273]">
                              {tx.ticket_label_snapshot}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums font-bold text-[#162633]">
                            {formatRupiah(tx.total_amount)}
                          </td>
                          <td className="py-3 px-4 space-y-1">
                            <span className="block text-xs font-semibold text-[#4B6273]">
                              {tx.payment_method} | {tx.transaction_status}
                            </span>
                            <StatusBadge
                              status={tx.payment_status}
                              label={paymentStatusLabel(tx.payment_status)}
                            />
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setDetailTarget(tx)}
                                className="min-h-[38px] px-3 rounded-full border border-[#D6E4EE] hover:bg-[#E8F2F8] text-xs font-semibold text-[#162633] inline-flex items-center gap-1 transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Detail</span>
                              </button>
                              {canConfirm && tx.payment_status === "MENUNGGU_PEMBAYARAN" && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmTarget(tx);
                                    setAmountReceived(tx.total_amount);
                                    setQrisRef("");
                                  }}
                                  className="min-h-[38px] px-3 rounded-full bg-[#0B4D70] hover:bg-[#083A56] text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                                >
                                  {tx.payment_method === "TUNAI" ? (
                                    <Banknote className="w-3.5 h-3.5" aria-hidden="true" />
                                  ) : (
                                    <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                                  )}
                                  <span>
                                    {tx.payment_method === "TUNAI" ? "Terima Tunai" : "Verifikasi QRIS"}
                                  </span>
                                </button>
                              )}
                              {canCancel && tx.payment_status === "MENUNGGU_PEMBAYARAN" && (
                                <button
                                  type="button"
                                  onClick={() => void handleCancelTx(tx)}
                                  className="min-h-[38px] px-3 rounded-full border border-[#FECACA] hover:bg-[#FEF2F2] text-[#BA1A1A] text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                                >
                                  <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Batalkan</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Modal Detail */}
            {detailTarget && (
              <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="tx-detail-title"
                  className="bg-white border border-[#D6E4EE] rounded-[20px] max-w-md w-full p-6 space-y-4 shadow-serenity"
                >
                  <div className="flex items-center justify-between">
                    <h2 id="tx-detail-title" className="font-display font-semibold text-lg text-[#162633]">
                      Detail{" "}
                      <span className="font-mono-code text-[#0B4D70]">
                        {detailTarget.transaction_code}
                      </span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => setDetailTarget(null)}
                      aria-label="Tutup detail"
                      className="min-h-[40px] min-w-[40px] rounded-full hover:bg-[#F4F8FB] inline-flex items-center justify-center text-[#4B6273]"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="bg-[#F4F8FB] border border-[#D6E4EE] rounded-2xl p-4 text-xs space-y-2 text-[#162633]">
                    {detailTarget.visitor_category ? (
                      <p>
                        Kategori: <strong>{visitorCategoryLabel(detailTarget.visitor_category)}</strong>
                      </p>
                    ) : null}
                    <p>
                      Rincian Tiket: <strong>{detailTarget.ticket_label_snapshot}</strong>
                    </p>
                    {parseTicketBreakdownJson(detailTarget.ticket_breakdown_json).length > 0 ? (
                      <ul className="pl-4 list-disc space-y-1 text-[#4B6273]">
                        {parseTicketBreakdownJson(detailTarget.ticket_breakdown_json).map((it, idx) => (
                          <li key={`${it.tier_key}-${idx}`}>
                            <span className="text-[#162633] font-semibold">{it.label}</span>:{" "}
                            {it.quantity} x {formatRupiah(it.unit_price)} ={" "}
                            <strong className="text-[#0B4D70]">{formatRupiah(it.subtotal)}</strong>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>
                        Harga Satuan: <strong>{formatRupiah(detailTarget.unit_price_snapshot)}</strong>
                      </p>
                    )}
                    <p>
                      Jumlah Pengunjung: <strong>{detailTarget.visitor_count} orang</strong>
                    </p>
                    <p>
                      Total Tagihan: <strong>{formatRupiah(detailTarget.total_amount)}</strong>
                    </p>
                    <p>
                      Metode: <strong>{detailTarget.payment_method}</strong>
                    </p>
                  </div>

                  <Link
                    href={`/status/${detailTarget.transaction_code}`}
                    className="block text-center min-h-[44px] leading-[44px] rounded-full bg-[#E8F2F8] hover:bg-[#D6E4EE] text-[#0B4D70] text-xs font-semibold transition-colors"
                  >
                    Buka Halaman Bukti Pengunjung
                  </Link>
                </div>
              </div>
            )}

            {/* Modal Konfirmasi Tunai / QRIS */}
            {confirmTarget && (
              <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="confirm-pay-title"
                  className="bg-white border border-[#D6E4EE] rounded-[20px] max-w-md w-full p-6 space-y-4 shadow-serenity"
                >
                  <div className="flex items-center justify-between">
                    <h2 id="confirm-pay-title" className="font-display font-semibold text-lg text-[#162633]">
                      {confirmTarget.payment_method === "TUNAI"
                        ? "Konfirmasi Pembayaran Tunai"
                        : "Verifikasi Pembayaran QRIS"}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setConfirmTarget(null)}
                      aria-label="Tutup dialog"
                      className="min-h-[40px] min-w-[40px] rounded-full hover:bg-[#F4F8FB] inline-flex items-center justify-center text-[#4B6273]"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="bg-[#F4F8FB] border border-[#D6E4EE] rounded-2xl p-4 text-sm space-y-1.5 text-[#162633]">
                    <p>
                      Kode Transaksi:{" "}
                      <strong className="font-mono-code text-[#0B4D70]">
                        {confirmTarget.transaction_code}
                      </strong>
                    </p>
                    <p>
                      Pengunjung: <strong>{confirmTarget.visitor_count} orang</strong>
                    </p>
                    <p>
                      Total Tagihan:{" "}
                      <strong className="tabular-nums">{formatRupiah(confirmTarget.total_amount)}</strong>
                    </p>
                  </div>

                  <form onSubmit={handleConfirmPayment} className="space-y-4">
                    {confirmTarget.payment_method === "TUNAI" ? (
                      <>
                        <div>
                          <label htmlFor="cash-received" className="block text-xs font-semibold text-[#162633] mb-1.5">
                            Uang Tunai Diterima (Rp)
                          </label>
                          <input
                            id="cash-received"
                            type="number"
                            min={confirmTarget.total_amount}
                            step={500}
                            value={amountReceived}
                            onChange={(e) => setAmountReceived(Number(e.target.value))}
                            className="w-full min-h-[46px] px-4 rounded-xl border border-[#D6E4EE] bg-[#F4F8FB] text-base font-bold tabular-nums text-[#162633]"
                          />
                        </div>
                        <div className="bg-[#E8F2F8] border border-[#B8CFE0] rounded-2xl p-3.5 flex items-center justify-between text-sm">
                          <span className="font-semibold text-[#0B4D70]">Uang Kembalian</span>
                          <span className="font-extrabold text-lg text-[#0B4D70] tabular-nums">
                            {formatRupiah(Math.max(0, amountReceived - confirmTarget.total_amount))}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div>
                        <label htmlFor="qris-ref" className="block text-xs font-semibold text-[#162633] mb-1.5">
                          Nomor Referensi Mutasi QRIS (opsional)
                        </label>
                        <input
                          id="qris-ref"
                          type="text"
                          value={qrisRef}
                          onChange={(e) => setQrisRef(e.target.value)}
                          placeholder="Contoh: RRN / ID Transaksi QRIS"
                          className="w-full min-h-[44px] px-4 rounded-xl border border-[#D6E4EE] bg-[#F4F8FB] text-sm text-[#162633]"
                        />
                      </div>
                    )}

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmTarget(null)}
                        className="min-h-[44px] px-5 rounded-full border border-[#D6E4EE] hover:bg-[#F4F8FB] text-xs font-semibold text-[#162633]"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={
                          submitting ||
                          (confirmTarget.payment_method === "TUNAI" &&
                            amountReceived < confirmTarget.total_amount)
                        }
                        className="min-h-[44px] px-5 rounded-full bg-[#0B4D70] hover:bg-[#083A56] disabled:bg-[#B8CFE0] text-white text-xs font-semibold transition-colors"
                      >
                        {submitting ? "Memproses..." : "Konfirmasi Lunas"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        );
      }}
    </AdminShell>
  );
}
