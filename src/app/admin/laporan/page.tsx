"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Download, Printer, RefreshCw } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { downloadStructuredReportCsv } from "@/lib/csv-export";
import {
  downloadExcelWorkbook,
  type ExcelColumnSpec,
  type ExcelVisitorBreakdown,
} from "@/lib/excel-export";
import { formatDateTimeMakassar, formatRupiah } from "@/lib/format";

type ReportType =
  | "pendapatan"
  | "tiket"
  | "tunai"
  | "qris"
  | "validasi"
  | "transaksi";

const REPORT_TYPES: Array<{ id: ReportType; label: string }> = [
  { id: "pendapatan", label: "1. Laporan Pendapatan" },
  { id: "tiket", label: "2. Penjualan Tiket" },
  { id: "tunai", label: "3. Pembayaran Tunai" },
  { id: "qris", label: "4. Pembayaran QRIS" },
  { id: "validasi", label: "5. Validasi Tiket Masuk" },
  { id: "transaksi", label: "6. Semua Transaksi" },
];

interface ReportApiResponse {
  range: { date_from: string; date_to: string };
  comparison: {
    previous_range: { date_from: string; date_to: string };
    current_revenue: number;
    previous_revenue: number;
    current_paid_transactions: number;
    previous_paid_transactions: number;
    current_tickets_sold: number;
    previous_tickets_sold: number;
  };
  period_totals: {
    total_revenue: number;
    paid_transactions_count: number;
    all_transactions_count: number;
    cash_revenue: number;
    qris_revenue: number;
    tickets_sold: number;
  };
  visitor_breakdown?: ExcelVisitorBreakdown;
  report_rows: {
    revenue_rows: Array<Record<string, unknown>>;
    ticket_sales: Array<Record<string, unknown>>;
    cash_payments: Array<Record<string, unknown>>;
    qris_payments: Array<Record<string, unknown>>;
    ticket_validations: Array<Record<string, unknown>>;
    transactions: Array<Record<string, unknown>>;
  };
}

const VISITOR_GROUP_COLUMNS: ExcelColumnSpec[] = [
  { header: "Dewasa", group: "Local", kind: "integer", summarize: true },
  { header: "Anak-Anak", group: "Local", kind: "integer", summarize: true },
  { header: "Dewasa", group: "Umum", kind: "integer", summarize: true },
  { header: "Anak-Anak", group: "Umum", kind: "integer", summarize: true },
];

function ComparisonBar({
  label,
  current,
  previous,
  formatter,
}: {
  label: string;
  current: number;
  previous: number;
  formatter: (n: number) => string;
}) {
  const max = Math.max(1, current, previous);
  const currPct = Math.max(4, Math.round((current / max) * 100));
  const prevPct = Math.max(4, Math.round((previous / max) * 100));
  return (
    <div className="space-y-2.5 border border-[#D6E4EE] rounded-2xl p-4 bg-[#F4F8FB]">
      <p className="text-xs font-bold text-[#162633]">{label}</p>
      <div className="space-y-2 text-xs">
        <div>
          <div className="flex justify-between mb-1">
            <span className="text-[#0B4D70] font-semibold">Periode Ini</span>
            <span className="font-bold tabular-nums text-[#162633]">{formatter(current)}</span>
          </div>
          <div className="h-2.5 bg-white border border-[#D6E4EE] rounded-full overflow-hidden">
            <div className="h-full bg-[#0B4D70] rounded-full" style={{ width: `${currPct}%` }} />
          </div>
        </div>
        <div>
          <div className="flex justify-between mb-1">
            <span className="text-[#4B6273]">Periode Sebelumnya</span>
            <span className="font-semibold tabular-nums text-[#4B6273]">
              {formatter(previous)}
            </span>
          </div>
          <div className="h-2.5 bg-white border border-[#D6E4EE] rounded-full overflow-hidden">
            <div className="h-full bg-[#93B8D0] rounded-full" style={{ width: `${prevPct}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}

interface TopHeaderSegment {
  type: "single" | "group";
  label: string;
  colSpan: number;
  key: string;
}

function buildHeaderLayout(columns: ExcelColumnSpec[]) {
  const hasGroups = columns.some((c) => Boolean(c.group));
  if (!hasGroups) {
    return { hasGroups: false, topSegments: [] as TopHeaderSegment[], subColumns: [] as ExcelColumnSpec[] };
  }

  const topSegments: TopHeaderSegment[] = [];
  const subColumns: ExcelColumnSpec[] = [];

  let idx = 0;
  while (idx < columns.length) {
    const col = columns[idx];
    if (!col.group) {
      topSegments.push({
        type: "single",
        label: col.header,
        colSpan: 1,
        key: `single-${idx}-${col.header}`,
      });
      idx++;
    } else {
      const grp = col.group;
      let endIdx = idx;
      while (endIdx + 1 < columns.length && columns[endIdx + 1].group === grp) {
        endIdx++;
      }
      topSegments.push({
        type: "group",
        label: grp,
        colSpan: endIdx - idx + 1,
        key: `group-${idx}-${grp}`,
      });
      for (let k = idx; k <= endIdx; k++) {
        subColumns.push(columns[k]);
      }
      idx = endIdx + 1;
    }
  }

  return { hasGroups: true, topSegments, subColumns };
}

export default function AdminLaporanPage() {
  const [preset, setPreset] = useState("month");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [reportType, setReportType] = useState<ReportType>("pendapatan");
  const [data, setData] = useState<ReportApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ preset });
      if (preset === "custom" && dateFrom && dateTo) {
        qs.set("date_from", dateFrom);
        qs.set("date_to", dateTo);
      }
      const res = await fetch(`/api/admin/reports?${qs.toString()}`, { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean; data?: ReportApiResponse; error?: string };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error || "Gagal memuat laporan.");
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
      void loadReport();
    }
  }, [preset, dateFrom, dateTo, loadReport]);

  const activeTable = useMemo(() => {
    if (!data) {
      return {
        columns: [] as ExcelColumnSpec[],
        rows: [] as Array<Array<string | number>>,
      };
    }
    const r = data.report_rows;
    switch (reportType) {
      case "pendapatan":
        return {
          columns: [
            { header: "Kode Transaksi", kind: "code" },
            { header: "Tanggal", kind: "date" },
            ...VISITOR_GROUP_COLUMNS,
            { header: "Total Pengunjung", kind: "integer", summarize: true },
            { header: "Metode", kind: "code" },
            { header: "Total (LUNAS)", kind: "currency", summarize: true },
            { header: "Waktu", kind: "date" },
          ] satisfies ExcelColumnSpec[],
          rows: r.revenue_rows.map((x) => [
            String(x.transaction_code || "-"),
            String(x.transaction_date || "-"),
            Number(x.local_adult_count || 0),
            Number(x.local_child_count || 0),
            Number(x.general_adult_count || 0),
            Number(x.general_child_count || 0),
            Number(x.visitor_count || 0),
            String(x.payment_method || "-"),
            Number(x.total_amount || 0),
            formatDateTimeMakassar(String(x.created_at || "")),
          ]),
        };
      case "tiket":
        return {
          columns: [
            { header: "Kode Transaksi", kind: "code" },
            { header: "Tanggal", kind: "date" },
            { header: "Rincian Tiket", kind: "text" },
            ...VISITOR_GROUP_COLUMNS,
            { header: "Total Pengunjung", kind: "integer", summarize: true },
            { header: "Total", kind: "currency", summarize: true },
            { header: "Metode", kind: "code" },
          ] satisfies ExcelColumnSpec[],
          rows: r.ticket_sales.map((x) => [
            String(x.transaction_code || "-"),
            String(x.transaction_date || "-"),
            String(x.ticket_label || "-"),
            Number(x.local_adult_count || 0),
            Number(x.local_child_count || 0),
            Number(x.general_adult_count || 0),
            Number(x.general_child_count || 0),
            Number(x.visitor_count || 0),
            Number(x.total_amount || 0),
            String(x.payment_method || "-"),
          ]),
        };
      case "tunai":
        return {
          columns: [
            { header: "Kode Transaksi", kind: "code" },
            { header: "Tanggal", kind: "date" },
            ...VISITOR_GROUP_COLUMNS,
            { header: "Total Pengunjung", kind: "integer", summarize: true },
            { header: "Tagihan", kind: "currency", summarize: true },
            { header: "Diterima", kind: "currency", summarize: true },
            { header: "Kembalian", kind: "currency", summarize: true },
            { header: "Status", kind: "code" },
            { header: "Waktu Lunas", kind: "date" },
          ] satisfies ExcelColumnSpec[],
          rows: r.cash_payments.map((x) => [
            String(x.transaction_code || "-"),
            String(x.transaction_date || "-"),
            Number(x.local_adult_count || 0),
            Number(x.local_child_count || 0),
            Number(x.general_adult_count || 0),
            Number(x.general_child_count || 0),
            Number(x.visitor_count || 0),
            Number(x.payment_amount || 0),
            Number(x.amount_received || 0),
            Number(x.change_amount || 0),
            String(x.payment_status || "-"),
            formatDateTimeMakassar(String(x.paid_at || "")),
          ]),
        };
      case "qris":
        return {
          columns: [
            { header: "Kode Transaksi", kind: "code" },
            { header: "Tanggal", kind: "date" },
            { header: "Referensi", kind: "code" },
            ...VISITOR_GROUP_COLUMNS,
            { header: "Total Pengunjung", kind: "integer", summarize: true },
            { header: "Nominal", kind: "currency", summarize: true },
            { header: "Status", kind: "code" },
            { header: "Waktu Lunas", kind: "date" },
          ] satisfies ExcelColumnSpec[],
          rows: r.qris_payments.map((x) => [
            String(x.transaction_code || "-"),
            String(x.transaction_date || "-"),
            String(x.payment_reference || "-"),
            Number(x.local_adult_count || 0),
            Number(x.local_child_count || 0),
            Number(x.general_adult_count || 0),
            Number(x.general_child_count || 0),
            Number(x.visitor_count || 0),
            Number(x.payment_amount || 0),
            String(x.payment_status || "-"),
            formatDateTimeMakassar(String(x.paid_at || "")),
          ]),
        };
      case "validasi":
        return {
          columns: [
            { header: "Kode Tiket", kind: "code" },
            { header: "Jenis Tiket", kind: "text" },
            { header: "Kode Transaksi", kind: "code" },
            { header: "Tanggal", kind: "date" },
            ...VISITOR_GROUP_COLUMNS,
            { header: "Status Bayar", kind: "code" },
            { header: "Status Tiket", kind: "code" },
            { header: "Waktu Masuk", kind: "date" },
            { header: "Petugas", kind: "text" },
          ] satisfies ExcelColumnSpec[],
          rows: r.ticket_validations.map((x) => [
            String(x.ticket_code || "-"),
            String(x.ticket_type_label || "-"),
            String(x.transaction_code || "-"),
            String(x.transaction_date || "-"),
            Number(x.local_adult_count || 0),
            Number(x.local_child_count || 0),
            Number(x.general_adult_count || 0),
            Number(x.general_child_count || 0),
            String(x.payment_status || "-"),
            String(x.ticket_status || "-"),
            formatDateTimeMakassar(String(x.used_at || "")),
            String(x.validated_by || "-"),
          ]),
        };
      case "transaksi":
      default:
        return {
          columns: [
            { header: "Kode Transaksi", kind: "code" },
            { header: "Tanggal", kind: "date" },
            ...VISITOR_GROUP_COLUMNS,
            { header: "Total Pengunjung", kind: "integer", summarize: true },
            { header: "Metode", kind: "code" },
            { header: "Status Bayar", kind: "code" },
            { header: "Status Transaksi", kind: "code" },
            { header: "Total", kind: "currency", summarize: true },
          ] satisfies ExcelColumnSpec[],
          rows: r.transactions.map((x) => [
            String(x.transaction_code || "-"),
            String(x.transaction_date || "-"),
            Number(x.local_adult_count || 0),
            Number(x.local_child_count || 0),
            Number(x.general_adult_count || 0),
            Number(x.general_child_count || 0),
            Number(x.visitor_count || 0),
            String(x.payment_method || "-"),
            String(x.payment_status || "-"),
            String(x.transaction_status || "-"),
            Number(x.total_amount || 0),
          ]),
        };
    }
  }, [data, reportType]);

  const headerLayout = useMemo(
    () => buildHeaderLayout(activeTable.columns),
    [activeTable.columns]
  );

  const columnSums = useMemo(() => {
    return activeTable.columns.map((col, cIdx) => {
      if (!col.summarize || (col.kind !== "integer" && col.kind !== "currency")) {
        return null;
      }
      return activeTable.rows.reduce(
        (acc, row) => acc + (typeof row[cIdx] === "number" ? Number(row[cIdx]) : 0),
        0
      );
    });
  }, [activeTable]);

  const breakdown: ExcelVisitorBreakdown = useMemo(() => {
    if (data?.visitor_breakdown) {
      return data.visitor_breakdown;
    }
    return {
      local: {
        adult_count: 0,
        child_count: 0,
        total_count: 0,
        adult_revenue: 0,
        child_revenue: 0,
        total_revenue: 0,
      },
      general: {
        adult_count: 0,
        child_count: 0,
        total_count: 0,
        adult_revenue: 0,
        child_revenue: 0,
        total_revenue: 0,
      },
      total_visitors: data?.period_totals.tickets_sold || 0,
      total_revenue: data?.period_totals.total_revenue || 0,
    };
  }, [data]);

  function handleExportExcel() {
    if (!data) return;
    const reportLabel = REPORT_TYPES.find((r) => r.id === reportType)?.label || "Laporan";
    const cleanTitle = reportLabel.replace(/^\d+\.\s*/, "");
    downloadExcelWorkbook({
      filename: `laporan-${reportType}-${data.range.date_from}_sd_${data.range.date_to}.xlsx`,
      sheetName: cleanTitle,
      title: `KUNJUNGAN KOLAM MANDALA - ${cleanTitle.toUpperCase()}`,
      subtitle: `Periode: ${data.range.date_from} s.d. ${data.range.date_to} | Diekspor: ${formatDateTimeMakassar(new Date().toISOString())}`,
      summaryMetrics: [
        { label: "Total Pendapatan", value: data.period_totals.total_revenue, kind: "currency" },
        { label: "Pendapatan Tunai", value: data.period_totals.cash_revenue, kind: "currency" },
        { label: "Pendapatan QRIS", value: data.period_totals.qris_revenue, kind: "currency" },
        { label: "Total Pengunjung", value: data.period_totals.tickets_sold, kind: "integer" },
        { label: "Transaksi Lunas", value: data.period_totals.paid_transactions_count, kind: "integer" },
      ],
      visitorBreakdown: breakdown,
      columns: activeTable.columns,
      rows: activeTable.rows,
    });
  }

  function handleExportCsv() {
    if (!data) return;
    const reportLabel = REPORT_TYPES.find((r) => r.id === reportType)?.label || "Laporan";
    const cleanTitle = reportLabel.replace(/^\d+\.\s*/, "");
    const filename = `laporan-${reportType}-${data.range.date_from}_sd_${data.range.date_to}.csv`;
    downloadStructuredReportCsv(filename, {
      title: `KUNJUNGAN KOLAM MANDALA - ${cleanTitle.toUpperCase()}`,
      subtitle: `Periode: ${data.range.date_from} s.d. ${data.range.date_to} | Diekspor: ${formatDateTimeMakassar(new Date().toISOString())}`,
      visitorBreakdown: breakdown,
      columns: activeTable.columns,
      rows: activeTable.rows,
    });
  }

  return (
    <AdminShell
      title="Laporan Penjualan Tiket"
      subtitle="Laporan pendapatan LUNAS, rincian pengunjung Local & Umum (Dewasa dan Anak-Anak), serta ekspor CSV/Excel"
    >
      {() => (
        <div className="space-y-6">
          <section className="no-print bg-white border border-[#D6E4EE] rounded-[20px] p-5 space-y-4 shadow-serenity">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "today", label: "Harian (Hari Ini)" },
                  { id: "week", label: "Mingguan" },
                  { id: "month", label: "Bulanan" },
                  { id: "year", label: "Tahunan" },
                  { id: "custom", label: "Rentang Khusus" },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreset(p.id)}
                    className={`min-h-[40px] px-4 rounded-full text-xs font-semibold border transition-colors ${
                      preset === p.id
                        ? "bg-[#0B4D70] text-white border-[#0B4D70]"
                        : "bg-[#F4F8FB] text-[#4B6273] border-[#D6E4EE] hover:bg-[#E8F2F8] hover:text-[#0B4D70]"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!data || activeTable.rows.length === 0}
                  onClick={handleExportExcel}
                  className="min-h-[40px] px-4 rounded-full bg-[#0B4D70] hover:bg-[#083A56] disabled:bg-[#B8CFE0] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Ekspor Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  disabled={!data || activeTable.rows.length === 0}
                  onClick={handleExportCsv}
                  className="min-h-[40px] px-4 rounded-full border border-[#D6E4EE] text-[#4B6273] hover:bg-[#F4F8FB] disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[40px] px-4 rounded-full border border-[#D6E4EE] text-[#0B4D70] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#E8F2F8] transition-colors"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                  <span>Cetak Laporan</span>
                </button>
                <button
                  type="button"
                  onClick={() => void loadReport()}
                  aria-label="Segarkan laporan"
                  className="min-h-[40px] min-w-[40px] rounded-full border border-[#D6E4EE] inline-flex items-center justify-center hover:bg-[#E8F2F8] transition-colors"
                >
                  <RefreshCw className="w-4 h-4 text-[#0B4D70]" aria-hidden="true" />
                </button>
              </div>
            </div>

            {preset === "custom" && (
              <div className="flex flex-wrap gap-3 text-xs">
                <label className="flex items-center gap-1.5">
                  <span className="font-semibold text-[#4B6273]">Dari:</span>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="min-h-[38px] px-3 rounded-xl border border-[#D6E4EE] bg-[#F4F8FB] text-[#162633]"
                  />
                </label>
                <label className="flex items-center gap-1.5">
                  <span className="font-semibold text-[#4B6273]">Sampai:</span>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="min-h-[38px] px-3 rounded-xl border border-[#D6E4EE] bg-[#F4F8FB] text-[#162633]"
                  />
                </label>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-3 border-t border-[#D6E4EE]">
              {REPORT_TYPES.map((rt) => (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => setReportType(rt.id)}
                  className={`min-h-[38px] px-4 rounded-full text-xs font-semibold border transition-colors ${
                    reportType === rt.id
                      ? "bg-[#E8F2F8] text-[#0B4D70] border-[#0B4D70]"
                      : "bg-white text-[#4B6273] border-[#D6E4EE] hover:bg-[#F4F8FB]"
                  }`}
                >
                  {rt.label}
                </button>
              ))}
            </div>
          </section>

          {loading ? (
            <div className="bg-white border border-[#D6E4EE] rounded-[20px] p-8 h-48 animate-pulse" />
          ) : error || !data ? (
            <div className="bg-white border border-[#FECACA] rounded-[20px] p-5 flex items-start gap-3 text-[#BA1A1A] text-sm">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error || "Gagal memuat laporan."}</span>
            </div>
          ) : (
            <>
              <section className="print-card bg-white border border-[#D6E4EE] rounded-[20px] p-6 space-y-5 shadow-serenity">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6E4EE] pb-4">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#162633]">
                      Ringkasan Pendapatan Valid (Status LUNAS)
                    </h2>
                    <p className="text-xs text-[#4B6273]">
                      Periode {data.range.date_from} s.d. {data.range.date_to} (pembanding:{" "}
                      {data.comparison.previous_range.date_from} s.d.{" "}
                      {data.comparison.previous_range.date_to})
                    </p>
                  </div>
                  <p className="font-display text-2xl font-bold text-[#0B4D70] tabular-nums">
                    {formatRupiah(data.period_totals.total_revenue)}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="bg-[#F4F8FB] border border-[#D6E4EE] rounded-2xl p-4">
                    <p className="text-[#4B6273]">Pendapatan Tunai</p>
                    <p className="font-bold text-[#162633] mt-1 tabular-nums text-sm">
                      {formatRupiah(data.period_totals.cash_revenue)}
                    </p>
                  </div>
                  <div className="bg-[#F4F8FB] border border-[#D6E4EE] rounded-2xl p-4">
                    <p className="text-[#4B6273]">Pendapatan QRIS</p>
                    <p className="font-bold text-[#162633] mt-1 tabular-nums text-sm">
                      {formatRupiah(data.period_totals.qris_revenue)}
                    </p>
                  </div>
                  <div className="bg-[#F4F8FB] border border-[#D6E4EE] rounded-2xl p-4">
                    <p className="text-[#4B6273]">Total Tiket Terjual</p>
                    <p className="font-bold text-[#162633] mt-1 tabular-nums text-sm">
                      {data.period_totals.tickets_sold} pengunjung ({data.period_totals.paid_transactions_count} transaksi)
                    </p>
                  </div>
                </div>

                {/* Tabel Rekapitulasi Kategori Local (Dewasa, Anak-Anak) & Umum (Dewasa, Anak-Anak) */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#15658C]">
                    Rekapitulasi Pengunjung Local &amp; Umum (Status LUNAS)
                  </h3>
                  <div className="overflow-x-auto border border-[#D6E4EE] rounded-2xl">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-[#0B4D70] text-white">
                          <th
                            rowSpan={2}
                            className="py-2.5 px-4 font-semibold border-r border-white/20 align-middle"
                          >
                            Rincian
                          </th>
                          <th
                            colSpan={3}
                            className="py-2 px-4 font-semibold text-center border-r border-b border-white/20"
                          >
                            1. Local
                          </th>
                          <th
                            colSpan={3}
                            className="py-2 px-4 font-semibold text-center border-r border-b border-white/20"
                          >
                            2. Umum
                          </th>
                          <th
                            rowSpan={2}
                            className="py-2.5 px-4 font-semibold text-right align-middle"
                          >
                            Total Keseluruhan
                          </th>
                        </tr>
                        <tr className="bg-[#E8F2F8] text-[#0B4D70] border-b border-[#B8CFE0]">
                          <th className="py-2 px-3 font-semibold text-right border-r border-[#D6E4EE]">
                            Dewasa
                          </th>
                          <th className="py-2 px-3 font-semibold text-right border-r border-[#D6E4EE]">
                            Anak-Anak
                          </th>
                          <th className="py-2 px-3 font-bold text-right border-r border-[#B8CFE0]">
                            Total Local
                          </th>
                          <th className="py-2 px-3 font-semibold text-right border-r border-[#D6E4EE]">
                            Dewasa
                          </th>
                          <th className="py-2 px-3 font-semibold text-right border-r border-[#D6E4EE]">
                            Anak-Anak
                          </th>
                          <th className="py-2 px-3 font-bold text-right border-r border-[#B8CFE0]">
                            Total Umum
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#D6E4EE] tabular-nums">
                        <tr className="bg-white">
                          <td className="py-2.5 px-4 font-semibold text-[#162633] border-r border-[#D6E4EE]">
                            Jumlah Pengunjung
                          </td>
                          <td className="py-2.5 px-3 text-right text-[#162633] border-r border-[#D6E4EE]">
                            {breakdown.local.adult_count} orang
                          </td>
                          <td className="py-2.5 px-3 text-right text-[#162633] border-r border-[#D6E4EE]">
                            {breakdown.local.child_count} orang
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-[#0B4D70] bg-[#F4F8FB] border-r border-[#B8CFE0]">
                            {breakdown.local.total_count} orang
                          </td>
                          <td className="py-2.5 px-3 text-right text-[#162633] border-r border-[#D6E4EE]">
                            {breakdown.general.adult_count} orang
                          </td>
                          <td className="py-2.5 px-3 text-right text-[#162633] border-r border-[#D6E4EE]">
                            {breakdown.general.child_count} orang
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-[#0B4D70] bg-[#F4F8FB] border-r border-[#B8CFE0]">
                            {breakdown.general.total_count} orang
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold text-[#0B4D70] bg-[#E8F2F8]/60">
                            {breakdown.total_visitors} orang
                          </td>
                        </tr>
                        <tr className="bg-[#F4F8FB]/70">
                          <td className="py-2.5 px-4 font-semibold text-[#162633] border-r border-[#D6E4EE]">
                            Total Pendapatan (LUNAS)
                          </td>
                          <td className="py-2.5 px-3 text-right text-[#162633] border-r border-[#D6E4EE]">
                            {formatRupiah(breakdown.local.adult_revenue)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-[#162633] border-r border-[#D6E4EE]">
                            {formatRupiah(breakdown.local.child_revenue)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-[#0B4D70] bg-[#F4F8FB] border-r border-[#B8CFE0]">
                            {formatRupiah(breakdown.local.total_revenue)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-[#162633] border-r border-[#D6E4EE]">
                            {formatRupiah(breakdown.general.adult_revenue)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-[#162633] border-r border-[#D6E4EE]">
                            {formatRupiah(breakdown.general.child_revenue)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-[#0B4D70] bg-[#F4F8FB] border-r border-[#B8CFE0]">
                            {formatRupiah(breakdown.general.total_revenue)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold text-[#0B4D70] bg-[#E8F2F8]/60">
                            {formatRupiah(breakdown.total_revenue)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                  <ComparisonBar
                    label="Perbandingan Pendapatan Lunas"
                    current={data.comparison.current_revenue}
                    previous={data.comparison.previous_revenue}
                    formatter={(n) => formatRupiah(n)}
                  />
                  <ComparisonBar
                    label="Perbandingan Pengunjung (Tiket)"
                    current={data.comparison.current_tickets_sold}
                    previous={data.comparison.previous_tickets_sold}
                    formatter={(n) => `${n} orang`}
                  />
                  <ComparisonBar
                    label="Perbandingan Transaksi Lunas"
                    current={data.comparison.current_paid_transactions}
                    previous={data.comparison.previous_paid_transactions}
                    formatter={(n) => `${n} trx`}
                  />
                </div>
              </section>

              <section className="print-card bg-white border border-[#D6E4EE] rounded-[20px] overflow-hidden shadow-serenity">
                <div className="px-6 py-4 border-b border-[#D6E4EE] flex items-center justify-between">
                  <h2 className="font-display font-semibold text-lg text-[#162633]">
                    {REPORT_TYPES.find((r) => r.id === reportType)?.label}
                  </h2>
                  <span className="text-xs font-semibold text-[#4B6273] tabular-nums">
                    {activeTable.rows.length} baris
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-[#F4F8FB] border-b border-[#D6E4EE] text-[#4B6273]">
                      {!headerLayout.hasGroups ? (
                        <tr>
                          {activeTable.columns.map((col, idx) => (
                            <th key={idx} className="py-3 px-4 font-semibold whitespace-nowrap">
                              {col.header}
                            </th>
                          ))}
                        </tr>
                      ) : (
                        <>
                          <tr>
                            {headerLayout.topSegments.map((seg) =>
                              seg.type === "single" ? (
                                <th
                                  key={seg.key}
                                  rowSpan={2}
                                  className="py-2.5 px-4 font-semibold whitespace-nowrap align-middle border-b border-[#D6E4EE]"
                                >
                                  {seg.label}
                                </th>
                              ) : (
                                <th
                                  key={seg.key}
                                  colSpan={seg.colSpan}
                                  className="py-2 px-3 font-bold text-center whitespace-nowrap bg-[#0B4D70] text-white border-x border-b border-white/25"
                                >
                                  {seg.label}
                                </th>
                              )
                            )}
                          </tr>
                          <tr>
                            {headerLayout.subColumns.map((col, idx) => (
                              <th
                                key={`${col.group}-${col.header}-${idx}`}
                                className="py-2 px-3 font-semibold text-right whitespace-nowrap bg-[#E8F2F8] text-[#0B4D70] border-x border-b border-[#B8CFE0]"
                              >
                                {col.header}
                              </th>
                            ))}
                          </tr>
                        </>
                      )}
                    </thead>
                    <tbody className="divide-y divide-[#D6E4EE]">
                      {activeTable.rows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={activeTable.columns.length}
                            className="py-8 text-center text-[#4B6273]"
                          >
                            Tidak ada data untuk laporan ini pada periode terpilih.
                          </td>
                        </tr>
                      ) : (
                        activeTable.rows.map((row, idx) => (
                          <tr key={idx} className="hover:bg-[#F4F8FB]/60 transition-colors">
                            {row.map((cell, cIdx) => {
                              const colSpec = activeTable.columns[cIdx];
                              const isMoney = colSpec?.kind === "currency" && typeof cell === "number";
                              const isInt = colSpec?.kind === "integer" && typeof cell === "number";
                              const isGrouped = Boolean(colSpec?.group);
                              return (
                                <td
                                  key={cIdx}
                                  className={`py-2.5 px-3.5 tabular-nums whitespace-nowrap text-[#162633] ${
                                    isMoney || isInt ? "text-right" : ""
                                  } ${isGrouped ? "border-x border-[#E8F2F8] bg-[#F4F8FB]/45 font-medium" : ""}`}
                                >
                                  {isMoney ? formatRupiah(cell) : String(cell)}
                                </td>
                              );
                            })}
                          </tr>
                        ))
                      )}
                    </tbody>
                    {activeTable.rows.length > 0 && columnSums.some((s) => s !== null) && (
                      <tfoot className="bg-[#E8F2F8] border-t-2 border-[#0B4D70] text-[#0B4D70] font-bold">
                        <tr>
                          {activeTable.columns.map((col, cIdx) => {
                            const sumVal = columnSums[cIdx];
                            if (cIdx === 0 && sumVal === null) {
                              return (
                                <td key={cIdx} className="py-3 px-4 whitespace-nowrap">
                                  TOTAL ({activeTable.rows.length} baris)
                                </td>
                              );
                            }
                            if (sumVal !== null) {
                              return (
                                <td
                                  key={cIdx}
                                  className="py-3 px-3.5 text-right tabular-nums whitespace-nowrap"
                                >
                                  {col.kind === "currency" ? formatRupiah(sumVal) : sumVal}
                                </td>
                              );
                            }
                            return <td key={cIdx} className="py-3 px-3.5" />;
                          })}
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      )}
    </AdminShell>
  );
}
