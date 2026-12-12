import LegalPage from "@/components/LegalPage";
import { PublishedLegalPage, publishedLegalMetadata } from "@/components/legal/legal-pages";
import { terms } from "@/content/legal";
import { legalPublished } from "@/lib/legal-flag";

export async function generateMetadata({ searchParams }) {
  if (legalPublished()) return publishedLegalMetadata("terms", searchParams);
  return { title: { absolute: "Terms of service • quickshop" } };
}

export default function TermsPage({ searchParams }) {
  if (legalPublished()) return <PublishedLegalPage id="terms" searchParams={searchParams} />;
  return (
    <LegalPage
      eyebrow="TERMS OF SERVICE"
      title="Terms of service"
      subtitle="How quickshop works, what you are responsible for, and what we are. Based on Polish law."
      blocks={terms}
    />
  );
}
