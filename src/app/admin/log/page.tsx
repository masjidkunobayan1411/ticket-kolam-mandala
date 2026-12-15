"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatDateTimeMakassar } from "@/lib/format";

interface LogRow {
  log_id: string;
  admin_id: string;
  activity_type: string;
  activity_description: string;
  reference_id: string;
  created_at: string;
}

export default function AdminLogPage() {
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState("");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (typeFilter) qs.set("activity_type", typeFilter);
      const res = await fetch(`/api/admin/logs?${qs.toString()}`, { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean; data?: LogRow[] };
      if (res.ok && json.ok && json.data) setLogs(json.data);
    } finally {
      setLoading(false);
    }
  }, [typeFilter]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  return (
    <AdminShell
      title="Log Aktivitas Sistem"
      subtitle="Audit trail perubahan pembayaran, validasi tiket, harga, dan pengaturan"
    >
      {() => (
        <div className="space-y-4">
          <div className="bg-white border border-[#D6E4EE] rounded-[20px] p-5 flex flex-wrap items-center justify-between gap-3 shadow-serenity">
            <select
              aria-label="Filter tipe aktivitas"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="min-h-[44px] px-4 rounded-xl border border-[#D6E4EE] text-xs font-semibold bg-[#F4F8FB] text-[#162633]"
            >
              <option value="">Semua Aktivitas</option>
              <option value="TRANSACTION_CREATE">Transaksi Baru</option>
              <option value="PAYMENT_CONFIRMED">Konfirmasi Pembayaran</option>
              <option value="TICKET_REDEEM">Validasi Tiket</option>
              <option value="SETTINGS_UPDATE">Perubahan Pengaturan &amp; Harga</option>
            </select>
            <button
              type="button"
              onClick={() => void loadLogs()}
              className="min-h-[44px] px-4 rounded-full border border-[#D6E4EE] hover:bg-[#E8F2F8] text-xs font-semibold text-[#0B4D70] inline-flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Segarkan</span>
            </button>
          </div>

          <div className="bg-white border border-[#D6E4EE] rounded-[20px] overflow-hidden shadow-serenity">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#F4F8FB] border-b border-[#D6E4EE] text-[#4B6273]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Waktu</th>
                    <th className="py-3 px-4 font-semibold">Tipe</th>
                    <th className="py-3 px-4 font-semibold">Pelaku</th>
                    <th className="py-3 px-4 font-semibold">Deskripsi</th>
                    <th className="py-3 px-4 font-semibold">Referensi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6E4EE]">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[#4B6273]">
                        Memuat log aktivitas...
                      </td>
                    </tr>
                  ) : logs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[#4B6273]">
                        Belum ada catatan aktivitas.
                      </td>
                    </tr>
                  ) : (
                    logs.map((l) => (
                      <tr key={l.log_id} className="hover:bg-[#F4F8FB]/60 transition-colors">
                        <td className="py-2.5 px-4 text-[#4B6273] whitespace-nowrap">
                          {formatDateTimeMakassar(l.created_at)}
                        </td>
                        <td className="py-2.5 px-4 font-mono-code font-bold text-[#0B4D70]">
                          {l.activity_type}
                        </td>
                        <td className="py-2.5 px-4 font-mono-code text-[#162633]">{l.admin_id}</td>
                        <td className="py-2.5 px-4 text-[#162633]">{l.activity_description}</td>
                        <td className="py-2.5 px-4 font-mono-code text-[#4B6273]">
                          {l.reference_id || "-"}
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
