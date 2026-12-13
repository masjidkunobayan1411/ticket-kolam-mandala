import { apiError, apiOk } from "@/lib/api-response";
import { hashPassword } from "@/lib/crypto";
import { callGas } from "@/lib/gas-client";
import { requirePermission } from "@/lib/rbac";
import { createAdminSchema, updateAdminSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requirePermission("users:manage");
  if ("error" in auth) return apiError(auth.error, auth.status);

  try {
    const admins = await callGas("admin.list", {});
    return apiOk(admins);
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal memuat daftar admin.", 500);
  }
}

export async function POST(req: Request) {
  const auth = await requirePermission("users:manage");
  if ("error" in auth) return apiError(auth.error, auth.status);

  try {
    const json = await req.json();
    const parsed = createAdminSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(parsed.error.issues[0]?.message || "Data admin tidak valid.", 400);
    }
    const created = await callGas("admin.create", {
      username: parsed.data.username,
      password_hash: hashPassword(parsed.data.password),
      role: parsed.data.role,
      actor_id: auth.session.admin_id,
    });
    return apiOk(created, 201);
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal membuat akun admin.", 400);
  }
}

export async function PATCH(req: Request) {
  const auth = await requirePermission("users:manage");
  if ("error" in auth) return apiError(auth.error, auth.status);

  try {
    const json = await req.json();
    const parsed = updateAdminSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(parsed.error.issues[0]?.message || "Data pembaruan admin tidak valid.", 400);
    }
    const payload: Record<string, unknown> = {
      admin_id: parsed.data.admin_id,
      actor_id: auth.session.admin_id,
    };
    if (parsed.data.role) payload.role = parsed.data.role;
    if (parsed.data.status) payload.status = parsed.data.status;
    if (parsed.data.password) payload.password_hash = hashPassword(parsed.data.password);

    const updated = await callGas("admin.update", payload);
    return apiOk(updated);
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal memperbarui akun admin.", 400);
  }
}
