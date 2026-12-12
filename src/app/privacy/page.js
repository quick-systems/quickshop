import LegalPage from "@/components/LegalPage";
import { PublishedLegalPage, publishedLegalMetadata } from "@/components/legal/legal-pages";
import { privacy } from "@/content/legal";
import { legalPublished } from "@/lib/legal-flag";

export async function generateMetadata({ searchParams }) {
  if (legalPublished()) return publishedLegalMetadata("privacy", searchParams);
  return { title: { absolute: "Privacy policy • quickshop" } };
}

export default function PrivacyPage({ searchParams }) {
  if (legalPublished()) return <PublishedLegalPage id="privacy" searchParams={searchParams} />;
  return (
    <LegalPage
      eyebrow="PRIVACY POLICY"
      title="Privacy policy"
      subtitle="What quickshop collects, why, who it is shared with, and how long it is kept."
      blocks={privacy}
    />
  );
}
