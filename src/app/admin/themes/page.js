import { getServerSession } from "next-auth";

import ThemeAdmin, { ThemeAdminGate } from "@/components/admin/ThemeAdmin";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireThemeAdmin } from "@/lib/theme-admin";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Theme admin",
  robots: { index: false, follow: false, nocache: true },
};

export default async function ThemeAdminPage() {
  const session = await getServerSession(authOptions);
  const access = await requireThemeAdmin(session, { prisma });
  return (
    <div className="qs-ui">
      {access.admin ? <ThemeAdmin brand="quickshop" previewBase="" /> : <ThemeAdminGate status={access.status} brand="quickshop" />}
    </div>
  );
}
