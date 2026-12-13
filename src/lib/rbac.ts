import { cookies } from "next/headers";
import { verifySessionToken, type SessionPayload } from "./crypto";
import { hasPermission, type PermissionKey } from "./permissions";

export { hasPermission, type PermissionKey };

export const ADMIN_COOKIE_NAME = "km_admin_session";

export async function getAdminSessionFromCookies(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function requirePermission(
  permission: PermissionKey
): Promise<{ session: SessionPayload } | { error: string; status: number }> {
  const session = await getAdminSessionFromCookies();
  if (!session) {
    return { error: "Sesi admin tidak valid atau sudah berakhir. Silakan login kembali.", status: 401 };
  }
  if (!hasPermission(session.role, permission)) {
    return { error: "Anda tidak memiliki hak akses untuk tindakan ini.", status: 403 };
  }
  return { session };
}
