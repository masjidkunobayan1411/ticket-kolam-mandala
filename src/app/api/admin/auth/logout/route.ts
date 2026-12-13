import { apiOk } from "@/lib/api-response";
import { ADMIN_COOKIE_NAME } from "@/lib/rbac";

export async function POST() {
  const response = apiOk({ logged_out: true });
  response.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
