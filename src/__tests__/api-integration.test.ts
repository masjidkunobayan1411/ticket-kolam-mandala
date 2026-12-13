import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildCsvContent, buildStructuredReportCsv } from "../lib/csv-export";
import { buildExcelWorkbookBytes } from "../lib/excel-export";
import { resetInMemoryStore } from "../lib/in-memory-store";
import { ADMIN_COOKIE_NAME } from "../lib/rbac";

let mockCookieValue: string | undefined;

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === ADMIN_COOKIE_NAME && mockCookieValue
        ? { name, value: mockCookieValue }
        : undefined,
  }),
}));

import { POST as bootstrapAdmin } from "../app/api/admin/auth/bootstrap/route";
import { POST as loginAdmin } from "../app/api/admin/auth/login/route";
import { GET as getReports } from "../app/api/admin/reports/route";
import { PATCH as updateSettings } from "../app/api/admin/settings/route";
import { POST as checkTicket } from "../app/api/admin/tickets/check/route";
import { POST as redeemTicket } from "../app/api/admin/tickets/redeem/route";
import { GET as getPublicConfig } from "../app/api/public/config/route";
import { POST as createTransaction } from "../app/api/public/transactions/route";
import { GET as getPublicTx } from "../app/api/public/transactions/[code]/route";

function jsonReq(url: string, method: string, body?: unknown) {
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
}

describe("End-to-End Ticket API Integration & CSV Export", () => {
  beforeEach(() => {
    process.env.USE_IN_MEMORY_STORE = "true";
    process.env.PAYMENT_MODE = "test_mode";
    mockCookieValue = undefined;
    resetInMemoryStore();
  });

  it("protects CSV export against formula injection and emits UTF-8 BOM", () => {
    const csv = buildCsvContent(["Kode", "Catatan", "Total"], [["KML-01", "=CMD('calc')", 50000]]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain(`"'=CMD('calc')"`);
    expect(csv).toContain(`"50000"`);
  });

  it("builds a styled OOXML .xlsx workbook with currency format, column widths, and totals", () => {
    const bytes = buildExcelWorkbookBytes({
      filename: "laporan-tiket.xlsx",
      sheetName: "Penjualan Tiket",
      title: "KUNJUNGAN KOLAM MANDALA - PENJUALAN TIKET",
      subtitle: "Periode: 2026-12-01 s.d. 2026-12-09",
      summaryMetrics: [
        { label: "Total Pendapatan", value: 150000, kind: "currency" },
        { label: "Total Pengunjung", value: 6, kind: "integer" },
      ],
      columns: [
        { header: "Kode Transaksi", kind: "code" },
        { header: "Pengunjung", kind: "integer", summarize: true },
        { header: "Total", kind: "currency", summarize: true },
        { header: "Catatan", kind: "text" },
      ],
      rows: [
        ["KML-01", 2, 50000, "=HYPERLINK(\"http://evil\")"],
        ["KML-02", 4, 100000, "Normal"],
      ],
    });

    // Valid PKZIP local header & EOCD signatures
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);

    const decoded = new TextDecoder("utf-8").decode(bytes);
    expect(decoded).toContain("[Content_Types].xml");
    expect(decoded).toContain("xl/styles.xml");
    expect(decoded).toContain("xl/worksheets/sheet1.xml");
    expect(decoded).toContain("&quot;Rp &quot;#,##0");
    expect(decoded).toContain("<mergeCells");
    expect(decoded).toContain("<cols>");
    expect(decoded).toContain("TOTAL (2 baris)");
    expect(decoded).toContain("<v>150000</v>");
    expect(decoded).toContain("&apos;=HYPERLINK(");
  });

  it("builds nested Local (Dewasa, Anak-Anak) and Umum (Dewasa, Anak-Anak) tables in Excel and CSV exports", () => {
    const columns = [
      { header: "Kode Transaksi", kind: "code" as const },
      { header: "Tanggal", kind: "date" as const },
      { header: "Dewasa", group: "Local", kind: "integer" as const, summarize: true },
      { header: "Anak-Anak", group: "Local", kind: "integer" as const, summarize: true },
      { header: "Dewasa", group: "Umum", kind: "integer" as const, summarize: true },
      { header: "Anak-Anak", group: "Umum", kind: "integer" as const, summarize: true },
      { header: "Total Pengunjung", kind: "integer" as const, summarize: true },
      { header: "Total", kind: "currency" as const, summarize: true },
    ];
    const rows = [
      ["KML-01", "2026-12-13", 2, 1, 0, 0, 3, 6000],
      ["KML-02", "2026-12-13", 0, 0, 2, 3, 5, 16000],
    ];
    const visitorBreakdown = {
      local: {
        adult_count: 2,
        child_count: 1,
        total_count: 3,
        adult_revenue: 4000,
        child_revenue: 2000,
        total_revenue: 6000,
      },
      general: {
        adult_count: 2,
        child_count: 3,
        total_count: 5,
        adult_revenue: 10000,
        child_revenue: 6000,
        total_revenue: 16000,
      },
      total_visitors: 8,
      total_revenue: 22000,
    };

    const xlsxBytes = buildExcelWorkbookBytes({
      filename: "laporan-pendapatan.xlsx",
      sheetName: "Laporan Pendapatan",
      title: "KUNJUNGAN KOLAM MANDALA - LAPORAN PENDAPATAN",
      subtitle: "Periode: 2026-12-01 s.d. 2026-12-13",
      visitorBreakdown,
      columns,
      rows,
    });
    const xml = new TextDecoder("utf-8").decode(xlsxBytes);
    expect(xml).toContain("1. LOCAL");
    expect(xml).toContain("2. UMUM");
    expect(xml).toContain("Total Local");
    expect(xml).toContain("Total Umum");
    expect(xml).toContain("<t>Local</t>");
    expect(xml).toContain("<t>Umum</t>");
    expect(xml).toContain("<t>Dewasa</t>");
    expect(xml).toContain("<t>Anak-Anak</t>");
    // Horizontal merges for Local (cols C:D) and Umum (cols E:F) in main table header
    expect(xml).toMatch(/<mergeCell ref="C\d+:D\d+"\/>/);
    expect(xml).toMatch(/<mergeCell ref="E\d+:F\d+"\/>/);
    // Total row sums: Local Dewasa=2, Local Anak=1, Umum Dewasa=2, Umum Anak=3, Total Pengunjung=8, Total=22000
    expect(xml).toContain("TOTAL (2 baris)");
    expect(xml).toContain("<v>22000</v>");

    const csv = buildStructuredReportCsv({
      title: "KUNJUNGAN KOLAM MANDALA - LAPORAN PENDAPATAN",
      subtitle: "Periode: 2026-12-01 s.d. 2026-12-13",
      visitorBreakdown,
      columns,
      rows,
    });
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain(`"1. LOCAL"`);
    expect(csv).toContain(`"2. UMUM"`);
    expect(csv).toContain(`"Kode Transaksi","Tanggal","Local","Local","Umum","Umum","Total Pengunjung","Total"`);
    expect(csv).toContain(`"Kode Transaksi","Tanggal","Dewasa","Anak-Anak","Dewasa","Anak-Anak","Total Pengunjung","Total"`);
    expect(csv).toContain(`"TOTAL (2 baris)","","2","1","2","3","8","22000"`);
  });

  it("runs complete visitor count checkout, attached QRIS, cash confirmation, ticket scan, and reports", async () => {
    // 1. Unauthenticated settings update rejected 401
    const unauthRes = await updateSettings(
      jsonReq("http://localhost/api/admin/settings", "PATCH", {
        settings: [{ setting_name: "ticket_price", setting_value: "25000" }],
      })
    );
    expect(unauthRes.status).toBe(401);

    // 2. Bootstrap SUPER_ADMIN & Login
    const bootRes = await bootstrapAdmin(
      jsonReq("http://localhost/api/admin/auth/bootstrap", "POST", {
        username: "owner.mandala",
        password: "PasswordKuat2026!",
      })
    );
    expect(bootRes.status).toBe(201);

    const loginRes = await loginAdmin(
      jsonReq("http://localhost/api/admin/auth/login", "POST", {
        username: "owner.mandala",
        password: "PasswordKuat2026!",
      })
    );
    expect(loginRes.status).toBe(200);
    mockCookieValue = loginRes.cookies.get(ADMIN_COOKIE_NAME)?.value;
    expect(mockCookieValue).toBeTruthy();

    // 3. Admin configures attached QRIS image (default tariffs: Local 2000/2000, Umum 5000/2000)
    const setRes = await updateSettings(
      jsonReq("http://localhost/api/admin/settings", "PATCH", {
        settings: [
          { setting_name: "qris_image_url", setting_value: "https://example.com/qris-mandala.png" },
          { setting_name: "qris_merchant_name", setting_value: "Kolam Mandala Official" },
        ],
      })
    );
    expect(setRes.status).toBe(200);

    // 4. Public config returns all 4 ticket_prices and attached QRIS info
    const cfgJson = (await (await getPublicConfig()).json()) as {
      ok: boolean;
      data: {
        ticket_price: number;
        ticket_prices: {
          local_adult: number;
          local_child: number;
          general_adult: number;
          general_child: number;
        };
        settings: Record<string, string>;
      };
    };
    expect(cfgJson.ok).toBe(true);
    expect(cfgJson.data.ticket_prices).toEqual({
      local_adult: 2000,
      local_child: 2000,
      general_adult: 5000,
      general_child: 2000,
    });
    expect(cfgJson.data.ticket_price).toBe(5000);
    expect(cfgJson.data.settings.qris_image_url).toBe("https://example.com/qris-mandala.png");

    // 4b. Empty ticket selection is rejected with 400
    const emptyTxRes = await createTransaction(
      jsonReq("http://localhost/api/public/transactions", "POST", {
        local_adult_count: 0,
        local_child_count: 0,
        general_adult_count: 0,
        general_child_count: 0,
        payment_method: "QRIS",
      })
    );
    expect(emptyTxRes.status).toBe(400);

    // 5. Visitor submits Umum: 2 Dewasa (5000) + 1 Anak-Anak (2000) via QRIS -> 12000
    const qrisTxRes = await createTransaction(
      jsonReq("http://localhost/api/public/transactions", "POST", {
        general_adult_count: 2,
        general_child_count: 1,
        payment_method: "QRIS",
      })
    );
    expect(qrisTxRes.status).toBe(201);
    const qrisBody = (await qrisTxRes.json()) as {
      data: {
        transaction_code: string;
        visitor_category: string;
        total_amount: number;
        payment_status: string;
        transaction_status: string;
        tickets: Array<{
          ticket_code: string;
          ticket_type_label: string;
          ticket_status: string;
          used_at: string | null;
          qr_token: string | null;
        }>;
      };
    };
    expect(qrisBody.data.visitor_category).toBe("UMUM");
    expect(qrisBody.data.total_amount).toBe(12000);
    expect(qrisBody.data.payment_status).toBe("LUNAS");
    expect(qrisBody.data.transaction_status).toBe("SELESAI");
    expect(qrisBody.data.tickets).toHaveLength(3);
    expect(qrisBody.data.tickets[0].ticket_type_label).toBe("Umum - Dewasa");
    expect(qrisBody.data.tickets[2].ticket_type_label).toBe("Umum - Anak-Anak");
    const token1 = qrisBody.data.tickets[0].qr_token!;
    expect(token1).toBeTruthy();
    expect(qrisBody.data.tickets[0].ticket_status).toBe("SUDAH_DIGUNAKAN");
    expect(qrisBody.data.tickets[0].used_at).toBeTruthy();

    // 6. Public lookup reveals already-validated tickets immediately
    const lookupRes = await getPublicTx(
      new Request(`http://localhost/api/public/transactions/${qrisBody.data.transaction_code}`),
      { params: Promise.resolve({ code: qrisBody.data.transaction_code }) }
    );
    const lookupJson = (await lookupRes.json()) as {
      data: { payment_status: string; tickets: Array<{ ticket_status: string; qr_token: string | null }> };
    };
    expect(lookupJson.data.payment_status).toBe("LUNAS");
    expect(lookupJson.data.tickets[0].qr_token).toBeTruthy();
    expect(lookupJson.data.tickets[0].ticket_status).toBe("SUDAH_DIGUNAKAN");

    // 7. Re-checking / duplicate redeem safely sees ticket as already validated
    const chkUsed = (await (
      await checkTicket(
        jsonReq("http://localhost/api/admin/tickets/check", "POST", {
          code_or_token: qrisBody.data.tickets[0].ticket_code,
        })
      )
    ).json()) as { data: { scan_status: string; can_redeem: boolean } };
    expect(chkUsed.data.scan_status).toBe("SUDAH_DIGUNAKAN");
    expect(chkUsed.data.can_redeem).toBe(false);

    const dupRedeem = (await (
      await redeemTicket(jsonReq("http://localhost/api/admin/tickets/redeem", "POST", { code_or_token: token1 }))
    ).json()) as { data: { success: boolean; scan_status: string } };
    expect(dupRedeem.data.success).toBe(false);
    expect(dupRedeem.data.scan_status).toBe("SUDAH_DIGUNAKAN");

    // 8. Cash transaction for Local (1 Dewasa 2000 + 1 Anak-Anak 2000 = 4000)
    const cashTxRes = await createTransaction(
      jsonReq("http://localhost/api/public/transactions", "POST", {
        local_adult_count: 1,
        local_child_count: 1,
        payment_method: "TUNAI",
      })
    );
    expect(cashTxRes.status).toBe(201);
    const cashBody = (await cashTxRes.json()) as {
      data: {
        visitor_category: string;
        total_amount: number;
        payment_status: string;
        tickets: Array<{ ticket_type_label: string; ticket_status: string; qr_token: string | null }>;
      };
    };
    expect(cashBody.data.visitor_category).toBe("LOCAL");
    expect(cashBody.data.total_amount).toBe(4000);
    expect(cashBody.data.payment_status).toBe("LUNAS");
    expect(cashBody.data.tickets[0].ticket_type_label).toBe("Local - Dewasa");
    expect(cashBody.data.tickets[1].ticket_type_label).toBe("Local - Anak-Anak");
    expect(cashBody.data.tickets[0].qr_token).toBeTruthy();
    expect(cashBody.data.tickets[0].ticket_status).toBe("SUDAH_DIGUNAKAN");

    // 9. Reports show exact totals (12000 QRIS + 4000 TUNAI = 16000, 5 tickets)
    const repRes = await getReports(new Request("http://localhost/api/admin/reports?preset=today"));
    const repJson = (await repRes.json()) as {
      data: {
        period_totals: {
          total_revenue: number;
          cash_revenue: number;
          qris_revenue: number;
          tickets_sold: number;
        };
        visitor_breakdown: {
          local: { adult_count: number; child_count: number; total_count: number; total_revenue: number };
          general: { adult_count: number; child_count: number; total_count: number; total_revenue: number };
          total_visitors: number;
          total_revenue: number;
        };
        report_rows: {
          revenue_rows: Array<Record<string, unknown>>;
          ticket_validations: Array<Record<string, unknown>>;
        };
      };
    };
    expect(repJson.data.period_totals.total_revenue).toBe(16000);
    expect(repJson.data.period_totals.qris_revenue).toBe(12000);
    expect(repJson.data.period_totals.cash_revenue).toBe(4000);
    expect(repJson.data.period_totals.tickets_sold).toBe(5);
    expect(repJson.data.visitor_breakdown.local).toMatchObject({
      adult_count: 1,
      child_count: 1,
      total_count: 2,
      total_revenue: 4000,
    });
    expect(repJson.data.visitor_breakdown.general).toMatchObject({
      adult_count: 2,
      child_count: 1,
      total_count: 3,
      total_revenue: 12000,
    });
    expect(repJson.data.visitor_breakdown.total_visitors).toBe(5);
    expect(repJson.data.report_rows.ticket_validations).toHaveLength(5);
  });

  it("coerces numeric setting_value from Google Sheets into strings on PATCH /api/admin/settings", async () => {
    await bootstrapAdmin(
      jsonReq("http://localhost/api/admin/auth/bootstrap", "POST", {
        username: "superadmin",
        password: "StrongPassword123",
      })
    );
    const loginRes = await loginAdmin(
      jsonReq("http://localhost/api/admin/auth/login", "POST", {
        username: "superadmin",
        password: "StrongPassword123",
      })
    );
    const setCookie = loginRes.headers.get("set-cookie") || "";
    mockCookieValue = setCookie.split(";")[0].split("=")[1];

    const res = await updateSettings(
      jsonReq("http://localhost/api/admin/settings", "PATCH", {
        settings: [
          { setting_name: "ticket_price_general_adult", setting_value: 6000 },
          { setting_name: "payment_expiry_minutes_qris", setting_value: 15 },
          { setting_name: "qris_image_url", setting_value: "data:image/webp;base64,AA==" },
        ],
      })
    );
    expect(res.status).toBe(200);
    const cfg = (await (await getPublicConfig()).json()) as {
      data: { ticket_price: number; ticket_prices: { general_adult: number }; settings: Record<string, string> };
    };
    expect(cfg.data.ticket_price).toBe(6000);
    expect(cfg.data.ticket_prices.general_adult).toBe(6000);
    expect(cfg.data.settings.payment_expiry_minutes_qris).toBe("15");
  });
});
