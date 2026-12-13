"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { formatRupiah } from "@/lib/format";

interface DashboardResponse {
  range: { date_from: string; date_to: string };
  summary_cards: {
    today_transactions: number;
    today_revenue: number;
    today_visitors: number;
    period_tickets_sold: number;
    active_tickets_total: number;
    used_tickets_total: number;
    waiting_payment_count: number;
  };
  period_totals: {
    total_revenue: number;
    paid_transactions_count: number;
    all_transactions_count: number;
    cash_revenue: number;
    qris_revenue: number;
    tickets_sold: number;
  };
  charts: {
    daily_series: Array<{
      date: string;
      revenue: number;
      transactions: number;
      tickets_sold: number;
    }>;
  };
}

function SimpleBarPanel({
  title,
  items,
  valueFormatter,
  barColor,
}: {
  title: string;
  items: Array<{ label: string; value: number }>;
  valueFormatter: (n: number) => string;
  barColor: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <section className="bg-white border border-[#D6E4EE] rounded-[20px] p-6 space-y-4">
      <h3 className="font-display font-semibold text-lg text-[#162633]">{title}</h3>
      {items.length === 0 ? (
        <div className="bg-[#F4F8FB] border border-[#D6E4EE] rounded-xl py-8 px-4 text-center text-xs text-[#4B6273]">
          Menunggu data transaksi lunas pada rentang tanggal ini.
        </div>
      ) : (
        <div className="space-y-3">
          {items.slice(-10).map((item) => {
            const pct = Math.max(4, Math.round((item.value / max) * 100));
            return (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono-code text-[#4B6273]">{item.label}</span>
                  <span className="font-semibold text-[#162633] tabular-nums">
                    {valueFormatter(item.value)}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#F4F8FB] overflow-hidden">
                  <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default function AdminDashboardPage() {
  const [preset, setPreset] = useState("today");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ preset });
      if (preset === "custom" && dateFrom && dateTo) {
        qs.set("date_from", dateFrom);
        qs.set("date_to", dateTo);
      }
      const res = await fetch(`/api/admin/reports?${qs.toString()}`, { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean; data?: DashboardResponse; error?: string };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Gagal memuat ringkasan dashboard.");
      }
      setData(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [preset, dateFrom, dateTo]);

  useEffect(() => {
    if (preset !== "custom" || (dateFrom && dateTo)) {
      void loadData();
    }
  }, [preset, dateFrom, dateTo, loadData]);

  return (
    <AdminShell
      title="Dashboard Operasional"
      subtitle="Ringkasan penjualan tiket masuk, pendapatan Tunai & QRIS, dan validasi pintu"
    >
      {() => (
        <div className="space-y-6">
          <section className="bg-white border border-[#D6E4EE] rounded-[16px] p-4 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap gap-1.5 bg-[#F4F8FB] p-1 rounded-full border border-[#D6E4EE]">
              {[
                { id: "today", label: "Harian" },
                { id: "week", label: "Mingguan" },
                { id: "month", label: "Bulanan" },
                { id: "year", label: "Tahunan" },
                { id: "custom", label: "Khusus" },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPreset(p.id)}
                  className={`min-h-[40px] px-4 rounded-full text-xs font-medium transition-colors ${
                    preset === p.id
                      ? "bg-[#0B4D70] text-white"
                      : "text-[#4B6273] hover:text-[#0B4D70]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {preset === "custom" && (
              <div className="flex flex-wrap items-center gap-2">
                <div>
                  <label htmlFor="df" className="block text-[11px] font-medium text-[#4B6273]">
                    Dari Tanggal
                  </label>
                  <input
                    id="df"
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="min-h-[40px] px-3 rounded-xl border border-[#B8CFE0] bg-[#F4F8FB] text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="dt" className="block text-[11px] font-medium text-[#4B6273]">
                    Sampai Tanggal
                  </label>
                  <input
                    id="dt"
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="min-h-[40px] px-3 rounded-xl border border-[#B8CFE0] bg-[#F4F8FB] text-xs"
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => void loadData()}
              className="min-h-[42px] px-4 rounded-full border border-[#B8CFE0] text-xs font-medium text-[#0B4D70] hover:bg-[#E8F2F8] inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Segarkan</span>
            </button>
          </section>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-28 bg-white border border-[#D6E4EE] rounded-[16px] animate-pulse" />
              ))}
            </div>
          ) : error || !data ? (
            <div className="bg-white border border-[#FECACA] rounded-[16px] p-5 flex items-start gap-3 text-[#BA1A1A] text-sm">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error || "Gagal memuat data."}</span>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-white border border-[#D6E4EE] rounded-[16px] p-5 flex flex-col gap-1">
                  <span className="text-xs font-medium text-[#4B6273]">Penjualan Hari Ini</span>
                  <span className="font-display font-semibold text-2xl text-[#0B4D70] tabular-nums">
                    {formatRupiah(data.summary_cards.today_revenue)}
                  </span>
                  <span className="text-xs text-[#15658C] tabular-nums">
                    {data.summary_cards.today_transactions} transaksi | {data.summary_cards.today_visitors} pengunjung
                  </span>
                </div>

                <div className="bg-white border border-[#D6E4EE] rounded-[16px] p-5 flex flex-col gap-1">
                  <span className="text-xs font-medium text-[#4B6273]">Tiket Terjual (Periode)</span>
                  <span className="font-display font-semibold text-2xl text-[#162633] tabular-nums">
                    {data.summary_cards.period_tickets_sold} tiket
                  </span>
                  <span className="text-xs text-[#4B6273]">Total periode aktif</span>
                </div>

                <div className="bg-[#0B4D70] text-white rounded-[16px] p-5 flex flex-col gap-1">
                  <span className="text-xs font-medium text-[#A9D2E8]">Total Pendapatan Lunas</span>
                  <span className="font-display font-semibold text-2xl text-white tabular-nums">
                    {formatRupiah(data.period_totals.total_revenue)}
                  </span>
                  <span className="text-xs text-white/80 tabular-nums">
                    Tunai: {formatRupiah(data.period_totals.cash_revenue)} | QRIS:{" "}
                    {formatRupiah(data.period_totals.qris_revenue)}
                  </span>
                </div>

                <div className="bg-white border border-[#D6E4EE] rounded-[16px] p-5 flex flex-col gap-1">
                  <span className="text-xs font-medium text-[#4B6273]">Menunggu Pembayaran</span>
                  <span className="font-display font-semibold text-2xl text-[#8F733F] tabular-nums">
                    {data.summary_cards.waiting_payment_count}
                  </span>
                </div>

                <div className="bg-white border border-[#D6E4EE] rounded-[16px] p-5 flex flex-col gap-1">
                  <span className="text-xs font-medium text-[#4B6273]">Tiket Belum Tervalidasi</span>
                  <span className="font-display font-semibold text-2xl text-[#15658C] tabular-nums">
                    {data.summary_cards.active_tickets_total}
                  </span>
                </div>

                <div className="bg-white border border-[#D6E4EE] rounded-[16px] p-5 flex flex-col gap-1">
                  <span className="text-xs font-medium text-[#4B6273]">Tiket Tervalidasi</span>
                  <span className="font-display font-semibold text-2xl text-[#162633] tabular-nums">
                    {data.summary_cards.used_tickets_total}
                  </span>
                </div>
              </div>

              <section className="bg-white border border-[#D6E4EE] rounded-[16px] p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <p className="text-xs font-medium text-[#4B6273]">
                    Periode aktif: {data.range.date_from} s.d. {data.range.date_to}
                  </p>
                  <p className="text-sm font-semibold text-[#162633]">Pintasan Operasional Petugas</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/admin/validasi"
                    className="min-h-[44px] px-5 rounded-full bg-[#0B4D70] hover:bg-[#083A56] text-white text-xs font-medium inline-flex items-center"
                  >
                    Scan Validasi Tiket
                  </Link>
                  <Link
                    href="/admin/transaksi"
                    className="min-h-[44px] px-5 rounded-full border border-[#B8CFE0] text-[#0B4D70] text-xs font-medium inline-flex items-center hover:bg-[#E8F2F8]"
                  >
                    Konfirmasi Tunai &amp; QRIS
                  </Link>
                  <Link
                    href="/admin/pengaturan"
                    className="min-h-[44px] px-5 rounded-full border border-[#B8CFE0] text-[#0B4D70] text-xs font-medium inline-flex items-center hover:bg-[#E8F2F8]"
                  >
                    Atur Harga &amp; QRIS
                  </Link>
                </div>
              </section>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <SimpleBarPanel
                  title="Grafik Pendapatan (Lunas)"
                  items={data.charts.daily_series.map((d) => ({ label: d.date, value: d.revenue }))}
                  valueFormatter={(n) => formatRupiah(n)}
                  barColor="bg-[#0B4D70]"
                />
                <SimpleBarPanel
                  title="Grafik Jumlah Pengunjung"
                  items={data.charts.daily_series.map((d) => ({
                    label: d.date,
                    value: d.tickets_sold,
                  }))}
                  valueFormatter={(n) => `${n} orang`}
                  barColor="bg-[#15658C]"
                />
                <SimpleBarPanel
                  title="Grafik Jumlah Transaksi"
                  items={data.charts.daily_series.map((d) => ({
                    label: d.date,
                    value: d.transactions,
                  }))}
                  valueFormatter={(n) => `${n} trx`}
                  barColor="bg-[#C4A46B]"
                />
              </div>
            </>
          )}
        </div>
      )}
    </AdminShell>
  );
}
