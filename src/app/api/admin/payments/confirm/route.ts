import { apiError, apiOk } from "@/lib/api-response";
import { callGas } from "@/lib/gas-client";
import { requirePermission } from "@/lib/rbac";
import { confirmPaymentSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const auth = await requirePermission("payments:confirm");
  if ("error" in auth) return apiError(auth.error, auth.status);

  try {
    const json = await req.json();
    const parsed = confirmPaymentSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(parsed.error.issues[0]?.message || "Input konfirmasi pembayaran tidak valid.", 400);
    }
    const updatedTx = await callGas("payments.confirm", {
      ...parsed.data,
      actor_id: auth.session.admin_id,
    });
    return apiOk(updatedTx);
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal mengonfirmasi pembayaran.", 400);
  }
}
