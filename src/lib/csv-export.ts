import type { ExcelColumnSpec, ExcelVisitorBreakdown } from "./excel-export";

function sanitizeCsvCell(raw: unknown): string {
  let str = String(raw ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildCsvContent(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): string {
  const headerLine = headers.map(sanitizeCsvCell).join(",");
  const bodyLines = rows.map((row) => row.map(sanitizeCsvCell).join(","));
  return `\uFEFF${[headerLine, ...bodyLines].join("\r\n")}`;
}

export interface StructuredCsvPayload {
  title: string;
  subtitle: string;
  visitorBreakdown?: ExcelVisitorBreakdown;
  columns: ExcelColumnSpec[];
  rows: Array<Array<string | number | null | undefined>>;
}

export function buildStructuredReportCsv(payload: StructuredCsvPayload): string {
  const allRows: Array<Array<string | number | null | undefined>> = [
    [payload.title],
    [payload.subtitle],
  ];

  if (payload.visitorBreakdown) {
    const vb = payload.visitorBreakdown;
    allRows.push([]);
    allRows.push([
      "REKAPITULASI KATEGORI",
      "1. LOCAL",
      "",
      "",
      "2. UMUM",
      "",
      "",
      "TOTAL KESELURUHAN",
    ]);
    allRows.push([
      "Rincian",
      "Dewasa",
      "Anak-Anak",
      "Total Local",
      "Dewasa",
      "Anak-Anak",
      "Total Umum",
      "Total",
    ]);
    allRows.push([
      "Jumlah Pengunjung (Orang)",
      vb.local.adult_count,
      vb.local.child_count,
      vb.local.total_count,
      vb.general.adult_count,
      vb.general.child_count,
      vb.general.total_count,
      vb.total_visitors,
    ]);
    allRows.push([
      "Total Pendapatan Lunas (Rp)",
      vb.local.adult_revenue,
      vb.local.child_revenue,
      vb.local.total_revenue,
      vb.general.adult_revenue,
      vb.general.child_revenue,
      vb.general.total_revenue,
      vb.total_revenue,
    ]);
  }

  allRows.push([]);

  const hasGroups = payload.columns.some((c) => Boolean(c.group));
  if (hasGroups) {
    allRows.push(payload.columns.map((c) => c.group || c.header));
  }
  allRows.push(payload.columns.map((c) => c.header));

  for (const r of payload.rows) {
    allRows.push(r);
  }

  if (payload.rows.length > 0 && payload.columns.some((c) => c.summarize)) {
    const sums = payload.columns.map((col, idx) => {
      if (idx === 0 && !col.summarize) {
        return `TOTAL (${payload.rows.length} baris)`;
      }
      if (col.summarize && (col.kind === "integer" || col.kind === "currency")) {
        return payload.rows.reduce(
          (acc, r) => acc + (typeof r[idx] === "number" ? Number(r[idx]) : 0),
          0
        );
      }
      return "";
    });
    allRows.push(sums);
  }

  const lines = allRows.map((row) =>
    row.length === 0 ? "" : row.map(sanitizeCsvCell).join(",")
  );
  return `\uFEFF${lines.join("\r\n")}`;
}

export function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): void {
  const content = buildCsvContent(headers, rows);
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadStructuredReportCsv(
  filename: string,
  payload: StructuredCsvPayload
): void {
  const content = buildStructuredReportCsv(payload);
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
