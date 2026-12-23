import { getServerSession } from "next-auth";
import { notFound } from "next/navigation";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { storefrontLook } from "@/lib/storefront-look";
import { draftTheme, validDraftId } from "@/lib/theme-drafts";
import { previewSample, previewView } from "@/lib/theme-preview";
import ThemePreviewFrame from "@/components/storefront/ThemePreviewFrame";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Theme preview",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

export default async function ThemePreview({ params, searchParams }) {
  const { id } = await params;
  const view = previewView((await searchParams)?.view);
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId || !validDraftId(id)) notFound();

  const draft = await prisma.themeDraft.findFirst({
    where: { id, ownerId: userId, owner: { deletedAt: null } },
    select: { id: true, data: true },
  });
  if (!draft) notFound();

  return <ThemePreviewFrame draftId={draft.id} initialLook={storefrontLook(draftTheme(draft))} sample={previewSample()} view={view} />;
}
