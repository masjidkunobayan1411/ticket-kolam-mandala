import { apiError, apiOk } from "@/lib/api-response";
import { callGas } from "@/lib/gas-client";
import { requirePermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requirePermission("payments:read");
  if ("error" in auth) return apiError(auth.error, auth.status);

  try {
    const { searchParams } = new URL(req.url);
    const payments = await callGas("payments.list", {
      payment_status: searchParams.get("payment_status") || "",
      payment_method: searchParams.get("payment_method") || "",
    });
    return apiOk(payments);
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal memuat data pembayaran.", 500);
  }
}
