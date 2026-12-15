import { apiError, apiOk } from "@/lib/api-response";
import { callGas } from "@/lib/gas-client";
import { requirePermission } from "@/lib/rbac";
import { normalizeMakassarDateOnly, type RawGasTransaction } from "@/lib/report-builder";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requirePermission("transactions:read");
  if ("error" in auth) return apiError(auth.error, auth.status);

  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const paymentStatus = searchParams.get("payment_status") || "";
    const paymentMethod = searchParams.get("payment_method") || "";
    const dateFrom = searchParams.get("date_from") || "";
    const dateTo = searchParams.get("date_to") || "";

    const rawTransactions = await callGas<RawGasTransaction[]>("transactions.list", {
      search,
      payment_status: paymentStatus,
      payment_method: paymentMethod,
      date_from: process.env.USE_IN_MEMORY_STORE === "true" ? dateFrom : "",
      date_to: process.env.USE_IN_MEMORY_STORE === "true" ? dateTo : "",
    });

    const normalized = rawTransactions
      .map((tx) => ({
        ...tx,
        transaction_date: normalizeMakassarDateOnly(tx.transaction_date, tx.created_at),
      }))
      .filter((tx) => {
        if (dateFrom && tx.transaction_date < dateFrom) return false;
        if (dateTo && tx.transaction_date > dateTo) return false;
        return true;
      });

    return apiOk(normalized);
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal memuat daftar transaksi.", 500);
  }
}
