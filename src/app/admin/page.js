import { notFound } from "next/navigation";

import AdminLogin from "@/components/admin/AdminLogin";
import AdminPanel from "@/components/admin/AdminPanel";
import { isAdmin, isAdminConfigured } from "@/lib/admin-auth";
import { getAdminStats } from "@/lib/admin-stats";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin",
  robots: { index: false, follow: false, nocache: true },
};

export default async function AdminPage() {
  if (!isAdminConfigured()) notFound();

  if (!(await isAdmin())) {
    return (
      <div className="qs-ui">
        <AdminLogin />
      </div>
    );
  }

  const stats = await getAdminStats();
  return (
    <div className="qs-ui">
      <AdminPanel stats={stats} />
    </div>
  );
}
