import { apiError, apiOk } from "@/lib/api-response";
import { callGas } from "@/lib/gas-client";
import { requirePermission } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requirePermission("logs:read");
  if ("error" in auth) return apiError(auth.error, auth.status);

  try {
    const { searchParams } = new URL(req.url);
    const logs = await callGas("logs.list", {
      activity_type: searchParams.get("activity_type") || "",
      reference_id: searchParams.get("reference_id") || "",
      limit: Number(searchParams.get("limit") || 200),
    });
    return apiOk(logs);
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal memuat log aktivitas.", 500);
  }
}
