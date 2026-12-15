import { apiError, apiOk } from "@/lib/api-response";
import { hashPassword } from "@/lib/crypto";
import { callGas } from "@/lib/gas-client";
import { bootstrapAdminSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const status = await callGas<{ ready: boolean; missingSheets: string[]; hasAdmin: boolean }>(
      "setup.status",
      {}
    );
    return apiOk(status);
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal memeriksa status setup.", 500);
  }
}

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = bootstrapAdminSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(parsed.error.issues[0]?.message || "Data admin awal tidak valid.", 400);
    }

    const passwordHash = hashPassword(parsed.data.password);
    const created = await callGas("auth.bootstrapSuperAdmin", {
      username: parsed.data.username,
      password_hash: passwordHash,
    });

    return apiOk(created, 201);
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal membuat akun SUPER_ADMIN awal.", 400);
  }
}
