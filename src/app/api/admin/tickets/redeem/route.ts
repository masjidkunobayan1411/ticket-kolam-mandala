import { apiError, apiOk } from "@/lib/api-response";
import { callGas } from "@/lib/gas-client";
import { requirePermission } from "@/lib/rbac";
import { ticketActionSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const auth = await requirePermission("tickets:redeem");
  if ("error" in auth) return apiError(auth.error, auth.status);

  try {
    const json = await req.json();
    const parsed = ticketActionSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(parsed.error.issues[0]?.message || "Kode tiket wajib diisi.", 400);
    }
    const result = await callGas("tickets.redeem", {
      ...parsed.data,
      actor_id: auth.session.admin_id,
    });
    return apiOk(result);
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal memvalidasi tiket.", 400);
  }
}
