import { apiError, apiOk } from "@/lib/api-response";
import { callGas } from "@/lib/gas-client";
import { requirePermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requirePermission("tickets:check");
  if ("error" in auth) return apiError(auth.error, auth.status);

  try {
    const { searchParams } = new URL(req.url);
    const tickets = await callGas("tickets.list", {
      ticket_status: searchParams.get("ticket_status") || "",
      search: searchParams.get("search") || "",
    });
    return apiOk(tickets);
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal memuat daftar tiket.", 500);
  }
}
