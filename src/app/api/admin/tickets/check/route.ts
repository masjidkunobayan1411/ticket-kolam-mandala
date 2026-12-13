import { apiError, apiOk } from "@/lib/api-response";
import { callGas } from "@/lib/gas-client";
import { requirePermission } from "@/lib/rbac";
import { ticketActionSchema } from "@/lib/validation";

export async function POST(req: Request) {
  const auth = await requirePermission("tickets:check");
  if ("error" in auth) return apiError(auth.error, auth.status);

  try {
    const json = await req.json();
    const parsed = ticketActionSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(parsed.error.issues[0]?.message || "Kode tiket wajib diisi.", 400);
    }
    const result = await callGas("tickets.check", parsed.data);
    return apiOk(result);
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal memeriksa tiket.", 400);
  }
}
