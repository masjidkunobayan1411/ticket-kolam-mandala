import { beforeEach, describe, expect, it } from "vitest";
import {
  computeMidtransSignature,
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "../lib/crypto";
import {
  buildGasCacheKey,
  getOrFetchGasCached,
  invalidateGasCachePrefixes,
} from "../lib/gas-cache";
import { dispatchInMemoryGas, resetInMemoryStore } from "../lib/in-memory-store";
import { hasPermission } from "../lib/permissions";
import { buildReportPayloadFromLists } from "../lib/report-builder";
import type { TransactionView } from "../lib/types";

describe("Kolam Mandala Ticket Backend & Security Logic", () => {
  beforeEach(() => {
    resetInMemoryStore();
  });

  it("hashes and verifies admin passwords with scrypt and validates HMAC session tokens", () => {
    const hash = hashPassword("MandalaAman2026!");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(verifyPassword("MandalaAman2026!", hash)).toBe(true);
    expect(verifyPassword("SalahPassword", hash)).toBe(false);

    const token = signSessionToken({
      admin_id: "ADM-1",
      username: "owner",
      role: "SUPER_ADMIN",
    });
    const decoded = verifySessionToken(token);
    expect(decoded?.admin_id).toBe("ADM-1");
    expect(decoded?.role).toBe("SUPER_ADMIN");
    expect(verifySessionToken(`${token}tampered`)).toBeNull();
  });

  it("calculates Local and Umum (Dewasa & Anak-Anak) tariffs, rejects 0-priced tier, and preserves snapshots", async () => {
    // Default prices: Local Dewasa 2000, Local Anak 2000, Umum Dewasa 5000, Umum Anak 2000
    const localTx = (await dispatchInMemoryGas("transactions.create", {
      local_adult_count: 2,
      local_child_count: 1,
      general_adult_count: 0,
      general_child_count: 0,
      payment_method: "TUNAI",
    })) as TransactionView;

    expect(localTx.visitor_category).toBe("LOCAL");
    expect(localTx.visitor_count).toBe(3);
    expect(localTx.total_amount).toBe(6000);
    expect(localTx.tickets).toHaveLength(3);
    expect(localTx.tickets[0].ticket_type_label).toBe("Local - Dewasa");
    expect(localTx.tickets[0].unit_price_snapshot).toBe(2000);
    expect(localTx.tickets[2].ticket_type_label).toBe("Local - Anak-Anak");
    expect(localTx.tickets[2].unit_price_snapshot).toBe(2000);

    const umumTx = (await dispatchInMemoryGas("transactions.create", {
      local_adult_count: 0,
      local_child_count: 0,
      general_adult_count: 2,
      general_child_count: 3,
      payment_method: "QRIS",
    })) as TransactionView;

    expect(umumTx.visitor_category).toBe("UMUM");
    expect(umumTx.visitor_count).toBe(5);
    expect(umumTx.total_amount).toBe(16000); // (2 * 5000) + (3 * 2000)
    expect(umumTx.ticket_items).toHaveLength(2);
    expect(umumTx.tickets[0].ticket_type_label).toBe("Umum - Dewasa");
    expect(umumTx.tickets[0].unit_price_snapshot).toBe(5000);
    expect(umumTx.tickets[2].ticket_type_label).toBe("Umum - Anak-Anak");
    expect(umumTx.tickets[2].unit_price_snapshot).toBe(2000);

    // Rejects when a selected tier price is set to 0
    await dispatchInMemoryGas("settings.update", {
      settings: [{ setting_name: "ticket_price_general_adult", setting_value: "0" }],
    });
    await expect(
      dispatchInMemoryGas("transactions.create", {
        general_adult_count: 1,
        payment_method: "TUNAI",
      })
    ).rejects.toThrow(/belum ditetapkan/i);

    // Updating prices later preserves historical snapshot on existing transactions
    await dispatchInMemoryGas("settings.update", {
      settings: [{ setting_name: "ticket_price_general_adult", setting_value: "10000" }],
    });

    const fetched = (await dispatchInMemoryGas("transactions.getByCode", {
      transaction_code: umumTx.transaction_code,
    })) as TransactionView;
    expect(fetched.total_amount).toBe(16000);
    expect(fetched.ticket_items?.[0].unit_price).toBe(5000);
  });

  it("auto-validates tickets immediately on creation and blocks duplicate manual redemption", async () => {
    const tx = (await dispatchInMemoryGas("transactions.create", {
      visitor_count: 2,
      payment_method: "TUNAI",
    })) as TransactionView;

    expect(tx.payment_status).toBe("LUNAS");
    expect(tx.transaction_status).toBe("SELESAI");
    expect(tx.tickets).toHaveLength(2);
    expect(tx.tickets[0].qr_token).toBeTruthy();
    expect(tx.tickets[0].ticket_status).toBe("SUDAH_DIGUNAKAN");
    expect(tx.tickets[0].used_at).toBeTruthy();

    const preCheck = (await dispatchInMemoryGas("tickets.check", {
      code_or_token: tx.tickets[0].ticket_code,
    })) as { scan_status: string; can_redeem: boolean };
    expect(preCheck.scan_status).toBe("SUDAH_DIGUNAKAN");
    expect(preCheck.can_redeem).toBe(false);

    const redeemAgain = (await dispatchInMemoryGas("tickets.redeem", {
      code_or_token: tx.tickets[0].qr_token!,
      actor_id: "ADM-PINTU",
    })) as { success: boolean; scan_status: string };
    expect(redeemAgain.success).toBe(false);
    expect(redeemAgain.scan_status).toBe("SUDAH_DIGUNAKAN");

    const unknown = (await dispatchInMemoryGas("tickets.check", {
      code_or_token: "QR_PALSU_12345",
    })) as { scan_status: string };
    expect(unknown.scan_status).toBe("TIDAK_VALID");
  });

  it("records QRIS and TUNAI ticket purchases immediately in revenue reports", async () => {
    const qrisTx1 = (await dispatchInMemoryGas("transactions.create", {
      general_adult_count: 2,
      general_child_count: 1,
      payment_method: "QRIS",
    })) as TransactionView;
    expect(qrisTx1.payment_status).toBe("LUNAS");
    expect(qrisTx1.total_amount).toBe(12000);
    expect(qrisTx1.tickets[0].qr_token).toBeTruthy();

    const whDup = (await dispatchInMemoryGas("payments.webhook", {
      transaction_code: qrisTx1.transaction_code,
      payment_status: "LUNAS",
      payment_reference: "MID-QRIS-999",
      payment_amount: 12000,
    })) as { idempotent: boolean };
    expect(whDup.idempotent).toBe(true);

    const cashTx = (await dispatchInMemoryGas("transactions.create", {
      local_adult_count: 2,
      local_child_count: 2,
      payment_method: "TUNAI",
    })) as TransactionView;
    expect(cashTx.payment_status).toBe("LUNAS");
    expect(cashTx.total_amount).toBe(8000);

    const report = (await dispatchInMemoryGas("reports.dashboard")) as {
      period_totals: { total_revenue: number; qris_revenue: number; cash_revenue: number; tickets_sold: number };
    };
    expect(report.period_totals.total_revenue).toBe(20000);
    expect(report.period_totals.qris_revenue).toBe(12000);
    expect(report.period_totals.cash_revenue).toBe(8000);
    expect(report.period_totals.tickets_sold).toBe(7);
  });

  it("verifies RBAC matrix and Midtrans SHA-512 signature calculation", () => {
    expect(hasPermission("SUPER_ADMIN", "settings:write")).toBe(true);
    expect(hasPermission("KASIR", "payments:confirm")).toBe(true);
    expect(hasPermission("KASIR", "settings:write")).toBe(false);
    expect(hasPermission("PETUGAS_PINTU", "tickets:redeem")).toBe(true);
    expect(hasPermission("PETUGAS_PINTU", "payments:confirm")).toBe(false);

    const sig = computeMidtransSignature("KML-20261204-ABC123", "200", "50000.00", "SB-Mid-server-test");
    expect(sig).toHaveLength(128);
  });

  it("normalizes Google Sheets Date-serialized transaction_date values in Makassar report builder", () => {
    const fixedNow = new Date("2026-12-09T05:30:00.000Z"); // 2026-12-09 13:30 WITA
    const report = buildReportPayloadFromLists(
      [
        {
          transaction_id: "TX-GS-1",
          transaction_code: "KML-20261209-AAA111",
          transaction_date: "2026-12-08T16:00:00.000Z", // 2026-12-09 00:00 WITA serialized by Google Sheets
          ticket_label_snapshot: "Tiket Masuk Kolam Mandala",
          visitor_count: 3,
          unit_price_snapshot: 15000,
          total_amount: 45000,
          payment_method: "QRIS",
          payment_status: "LUNAS",
          transaction_status: "BERJALAN",
          created_at: "2026-12-09T04:00:00.000Z",
        },
      ],
      [
        {
          payment_id: "PAY-GS-1",
          transaction_id: "TX-GS-1",
          payment_method: "QRIS",
          payment_reference: "KML-20261209-AAA111",
          payment_amount: 45000,
          amount_received: 45000,
          change_amount: 0,
          payment_status: "LUNAS",
          paid_at: "2026-12-09T04:00:00.000Z",
        },
      ],
      [
        {
          ticket_id: "TIK-GS-1",
          transaction_id: "TX-GS-1",
          ticket_code: "TKT-11111111",
          ticket_status: "AKTIF",
        },
      ],
      { preset: "month" },
      fixedNow
    );

    expect(report.period_totals.total_revenue).toBe(45000);
    expect(report.period_totals.tickets_sold).toBe(3);
    expect(report.report_rows.ticket_sales).toHaveLength(1);
    expect(report.report_rows.ticket_sales[0].transaction_date).toBe("2026-12-09");
    expect(report.report_rows.qris_payments).toHaveLength(1);
    expect(report.report_rows.ticket_validations).toHaveLength(1);
    expect(report.summary_cards.today_revenue).toBe(45000);
  });

  it("coalesces concurrent GAS reads and clears cache prefixes on invalidation", async () => {
    const prevMode = process.env.USE_IN_MEMORY_STORE;
    process.env.USE_IN_MEMORY_STORE = "false";
    try {
      invalidateGasCachePrefixes();
      let calls = 0;
      const key = buildGasCacheKey("settings.get", {});
      const fetcher = async () => {
        calls += 1;
        await new Promise((r) => setTimeout(r, 15));
        return [{ setting_name: "ticket_price", setting_value: "15000" }];
      };

      const [a, b] = await Promise.all([
        getOrFetchGasCached(key, 10_000, fetcher),
        getOrFetchGasCached(key, 10_000, fetcher),
      ]);
      expect(calls).toBe(1);
      expect(a).toEqual(b);

      const c = await getOrFetchGasCached(key, 10_000, fetcher);
      expect(calls).toBe(1);
      expect(c).toEqual(a);

      invalidateGasCachePrefixes(["settings.get"]);
      await getOrFetchGasCached(key, 10_000, fetcher);
      expect(calls).toBe(2);
    } finally {
      invalidateGasCachePrefixes();
      process.env.USE_IN_MEMORY_STORE = prevMode;
    }
  });
});
