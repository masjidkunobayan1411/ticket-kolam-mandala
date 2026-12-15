import { apiError, apiOk } from "@/lib/api-response";
import { signSessionToken, verifyPassword } from "@/lib/crypto";
import { callGas } from "@/lib/gas-client";
import { ADMIN_COOKIE_NAME } from "@/lib/rbac";
import type { AdminRole, AdminStatus } from "@/lib/types";
import { adminLoginSchema } from "@/lib/validation";

interface AdminLoginRow {
  admin_id: string;
  username: string;
  password_hash: string;
  role: AdminRole;
  status: AdminStatus;
}

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = adminLoginSchema.safeParse(json);
    if (!parsed.success) {
      return apiError(parsed.error.issues[0]?.message || "Username atau password tidak valid.", 400);
    }

    const admin = await callGas<AdminLoginRow | null>("auth.getAdminForLogin", {
      username: parsed.data.username,
    });

    if (!admin || !verifyPassword(parsed.data.password, admin.password_hash)) {
      return apiError("Username atau password salah.", 401);
    }

    if (admin.status !== "AKTIF") {
      return apiError("Akun admin ini sedang dinonaktifkan.", 403);
    }

    const token = signSessionToken({
      admin_id: admin.admin_id,
      username: admin.username,
      role: admin.role,
    });

    const response = apiOk({
      admin_id: admin.admin_id,
      username: admin.username,
      role: admin.role,
    });

    response.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return response;
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Gagal memproses login.", 500);
  }
}
