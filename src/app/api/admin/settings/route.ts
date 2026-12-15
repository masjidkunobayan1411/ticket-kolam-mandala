import { apiError, apiOk } from "@/lib/api-response";
import { callGas } from "@/lib/gas-client";
import { requirePermission } from "@/lib/rbac";
import type { SettingItem } from "@/lib/types";
import { updateSettingsSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requirePermission("settings:read");
  if ("error" in auth) return apiError(auth.error, auth.status);

  try {
    const rawSettings = await callGas<SettingItem[]>("settings.get", {});
    const settings = rawSettings.map((item) => ({
      ...item,
      setting_name: String(item.setting_name ?? ""),
      setting_value: item.setting_value == null ? "" : String(item.setting_value),
    }));
    return apiOk(settings);
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal memuat pengaturan.", 500);
  }
}

export async function PATCH(req: Request) {
  const auth = await requirePermission("settings:write");
  if ("error" in auth) return apiError(auth.error, auth.status);

  try {
    const json = await req.json();
    const parsed = updateSettingsSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(parsed.error.issues[0]?.message || "Data pengaturan tidak valid.", 400);
    }
    const updated = await callGas("settings.update", {
      ...parsed.data,
      actor_id: auth.session.admin_id,
    });
    return apiOk(updated);
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal menyimpan pengaturan.", 400);
  }
}
