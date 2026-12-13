import { apiError, apiOk } from "@/lib/api-response";
import { isBrokenGasReportFlagged, markBrokenGasReportFlagged } from "@/lib/gas-cache";
import { callGas } from "@/lib/gas-client";
import { requirePermission } from "@/lib/rbac";
import {
  buildReportPayloadFromLists,
  type RawGasPayment,
  type RawGasTicket,
  type RawGasTransaction,
  type ReportDashboardPayload,
} from "@/lib/report-builder";

export const dynamic = "force-dynamic";

async function fetchReportsFromLists(preset: string, dateFrom: string, dateTo: string) {
  const [txs, payments, tickets] = await Promise.all([
    callGas<RawGasTransaction[]>("transactions.list", {}),
    callGas<RawGasPayment[]>("payments.list", {}),
    callGas<RawGasTicket[]>("tickets.list", {}),
  ]);
  return {
    hasAnyTx: txs.length > 0,
    payload: buildReportPayloadFromLists(txs, payments, tickets, {
      preset,
      date_from: dateFrom,
      date_to: dateTo,
    }),
  };
}

export async function GET(req: Request) {
  const auth = await requirePermission("dashboard:read");
  if ("error" in auth) return apiError(auth.error, auth.status);

  try {
    const { searchParams } = new URL(req.url);
    const preset = searchParams.get("preset") || "today";
    const dateFrom = searchParams.get("date_from") || "";
    const dateTo = searchParams.get("date_to") || "";

    if (process.env.USE_IN_MEMORY_STORE !== "true" && isBrokenGasReportFlagged()) {
      const fromLists = await fetchReportsFromLists(preset, dateFrom, dateTo);
      return apiOk(fromLists.payload);
    }

    const data = await callGas<ReportDashboardPayload>("reports.dashboard", {
      preset,
      date_from: dateFrom,
      date_to: dateTo,
    });

    if (
      process.env.USE_IN_MEMORY_STORE !== "true" &&
      (!data.visitor_breakdown || data.period_totals.all_transactions_count === 0)
    ) {
      const fromLists = await fetchReportsFromLists(preset, dateFrom, dateTo);
      if (!data.visitor_breakdown || fromLists.hasAnyTx) {
        markBrokenGasReportFlagged(300_000);
        return apiOk(fromLists.payload);
      }
    }

    return apiOk(data);
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal memuat laporan.", 500);
  }
}
