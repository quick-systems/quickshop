import { adminIdentity, checkPassword, isAdminConfigured, sessionCookie, COOKIE_NAME } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { rateLimit, getClientKey, tooMany } from "@/lib/ratelimit";
import { writeAudit } from "@/lib/theme-admin";

async function audit(adminId, action) {
  try {
    await writeAudit(prisma, { actorId: adminId, app: "quickshop", action, targetType: "admin_panel" });
  } catch (error) {
    console.error(`admin audit ${action} failed:`, error?.code ?? error?.message ?? error);
  }
}

export const dynamic = "force-dynamic";

export async function POST(request) {
  if (!isAdminConfigured()) {
    return Response.json({ error: true, message: "Not found" }, { status: 404 });
  }

  const limit = await rateLimit(`admin-login:${getClientKey(request)}`, 5, 60, { failClosed: true });
  if (!limit.ok) return tooMany(limit.retryAfter);

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: true, message: "Body must be JSON" }, { status: 400 });
  }

  // The password alone opens nothing: the request has to come from a signed-in admin account.
  const admin = await adminIdentity();
  if (!admin) {
    return Response.json({ error: true, message: "Not found" }, { status: 404 });
  }

  // Guesses also count per admin account, so spreading them over many addresses does not add any.
  const perAdmin = await rateLimit(`admin-login:user:${admin.id}`, 10, 900, { failClosed: true });
  if (!perAdmin.ok) return tooMany(perAdmin.retryAfter);

  if (!checkPassword(body?.password)) {
    await audit(admin.id, "admin_login_failed");
    return Response.json({ error: true, message: "Incorrect password" }, { status: 401 });
  }

  await audit(admin.id, "admin_login");
  const cookie = sessionCookie(admin.id);
  const response = Response.json({ error: false });
  response.headers.append(
    "Set-Cookie",
    [
      `${cookie.name}=${cookie.value}`,
      `Path=${cookie.options.path}`,
      `Max-Age=${cookie.options.maxAge}`,
      "HttpOnly",
      "SameSite=Lax",
      cookie.options.secure ? "Secure" : null,
    ]
      .filter(Boolean)
      .join("; "),
  );
  return response;
}

export async function DELETE() {
  const response = Response.json({ error: false });
  response.headers.append(
    "Set-Cookie",
    `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`,
  );
  return response;
}
