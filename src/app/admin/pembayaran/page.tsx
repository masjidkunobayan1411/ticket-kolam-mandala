"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { StatusBadge } from "@/components/visitor/StatusBadge";
import { formatDateTimeMakassar, formatRupiah, paymentStatusLabel } from "@/lib/format";
import type { PaymentRecord } from "@/lib/types";

export default function AdminPembayaranPage() {
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [methodFilter, setMethodFilter] = useState("");

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set("payment_status", statusFilter);
      if (methodFilter) qs.set("payment_method", methodFilter);
      const res = await fetch(`/api/admin/payments?${qs.toString()}`, { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean; data?: PaymentRecord[] };
      if (res.ok && json.ok && json.data) {
        setPayments(json.data);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, methodFilter]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  return (
    <AdminShell
      title="Manajemen Pembayaran"
      subtitle="Riwayat pembayaran Tunai & QRIS, referensi, nominal diterima/kembalian, dan waktu pelunasan"
    >
      {() => (
        <div className="space-y-5">
          <section className="bg-white border border-[#D6E4EE] rounded-[20px] p-5 flex flex-wrap items-center justify-between gap-3 shadow-serenity">
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Filter status pembayaran"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-h-[44px] px-4 rounded-xl border border-[#D6E4EE] text-xs font-semibold bg-[#F4F8FB] text-[#162633]"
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
                className="min-h-[44px] px-4 rounded-xl border border-[#D6E4EE] text-xs font-semibold bg-[#F4F8FB] text-[#162633]"
              >
                <option value="">Semua Metode</option>
                <option value="TUNAI">Tunai</option>
                <option value="QRIS">QRIS</option>
              </select>
            </div>

            <div className="flex gap-2">
              <Link
                href="/admin/transaksi"
                className="min-h-[44px] px-5 rounded-full bg-[#0B4D70] hover:bg-[#083A56] text-white text-xs font-semibold inline-flex items-center transition-colors"
              >
                Konfirmasi Tunai / QRIS
              </Link>
              <button
                type="button"
                onClick={() => void loadPayments()}
                className="min-h-[44px] px-4 rounded-full border border-[#D6E4EE] hover:bg-[#E8F2F8] text-xs font-semibold text-[#0B4D70] inline-flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Segarkan</span>
              </button>
            </div>
          </section>

          <div className="bg-white border border-[#D6E4EE] rounded-[20px] overflow-hidden shadow-serenity">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F4F8FB] border-b border-[#D6E4EE] text-xs text-[#4B6273]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Kode Transaksi</th>
                    <th className="py-3 px-4 font-semibold">Metode</th>
                    <th className="py-3 px-4 font-semibold">Referensi</th>
                    <th className="py-3 px-4 font-semibold text-right">Tagihan</th>
                    <th className="py-3 px-4 font-semibold text-right">Diterima / Kembali</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Waktu Bayar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6E4EE]">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-[#4B6273]">
                        Memuat daftar pembayaran...
                      </td>
                    </tr>
                  ) : payments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-[#4B6273]">
                        Belum ada data pembayaran.
                      </td>
                    </tr>
                  ) : (
                    payments.map((p) => (
                      <tr key={p.payment_id} className="hover:bg-[#F4F8FB]/60 transition-colors">
                        <td className="py-3 px-4 font-mono-code font-bold text-[#0B4D70]">
                          {p.transaction_code}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold text-[#162633]">{p.payment_method}</td>
                        <td className="py-3 px-4 font-mono-code text-xs text-[#4B6273]">
                          {p.payment_reference || "-"}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums font-bold text-[#162633]">
                          {formatRupiah(p.payment_amount)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-xs text-[#4B6273]">
                          {p.payment_status === "LUNAS"
                            ? `${formatRupiah(p.amount_received)} / ${formatRupiah(p.change_amount)}`
                            : "-"}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge
                            status={p.payment_status}
                            label={paymentStatusLabel(p.payment_status)}
                          />
                        </td>
                        <td className="py-3 px-4 text-xs text-[#4B6273]">
                          {formatDateTimeMakassar(p.paid_at)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
