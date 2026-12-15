import { apiError, apiOk } from "@/lib/api-response";
import { getAdminSessionFromCookies } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSessionFromCookies();
  if (!session) {
    return apiError("Belum login.", 401);
  }
  return apiOk({
    admin_id: session.admin_id,
    username: session.username,
    role: session.role,
  });
}
