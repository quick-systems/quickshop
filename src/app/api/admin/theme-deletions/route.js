import { adminOk, themeAdminRequest } from "@/lib/theme-admin-server";
import { deletionOverview } from "@/lib/theme-deletion";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const guard = await themeAdminRequest(request);
  if (guard.error) return guard.error;
  return adminOk({ requests: await deletionOverview(guard.prisma) });
}
