import { apiError, apiOk } from "@/lib/api-response";
import { callGas } from "@/lib/gas-client";
import { requirePermission } from "@/lib/rbac";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission("transactions:cancel");
  if ("error" in auth) return apiError(auth.error, auth.status);

  try {
    const { id } = await context.params;
    const body = (await req.json().catch(() => ({}))) as { reason?: string };
    const result = await callGas("transactions.cancel", {
      transaction_id: id,
      reason: body.reason || "Dibatalkan oleh admin",
      actor_id: auth.session.admin_id,
    });
    return apiOk(result);
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal membatalkan transaksi.", 400);
  }
}
