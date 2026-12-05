import { getServerSession } from "next-auth";
import { notFound } from "next/navigation";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { storefrontLook } from "@/lib/storefront-look";
import { requireThemeAdmin } from "@/lib/theme-admin";
import { previewSample } from "@/lib/theme-preview";
import { canonicalTheme, validReviewSubmissionId } from "@/lib/theme-review";
import ThemePreviewFrame from "@/components/storefront/ThemePreviewFrame";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Submission preview",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

export default async function SubmissionPreview({ params }) {
  const { id } = await params;
  if (!validReviewSubmissionId(id)) notFound();
  const session = await getServerSession(authOptions);
  const access = await requireThemeAdmin(session, { prisma });
  if (!access.admin) notFound();

  const row = await prisma.themeSubmission.findUnique({ where: { id }, select: { id: true, snapshot: true } });
  if (!row) notFound();
  const theme = canonicalTheme(row.snapshot);
  if (!theme.ok) notFound();

  return <ThemePreviewFrame draftId={null} initialLook={storefrontLook(theme.theme)} sample={previewSample()} />;
}
